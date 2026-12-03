import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildAssemblyCode, statusFromBalance } from "./format";
import {
  APPS_SCRIPT_TOKEN,
  APPS_SCRIPT_URL,
  readCounts,
  readInputs,
  readInventory,
  readOutputs,
  SHEET_ID,
  SHEET_URL,
} from "./google-sheets";
import { createDemoStore, type DemoStore } from "./demo-seed";
import type {
  AppData,
  CountLine,
  CreateItemPayload,
  InputRecord,
  InventoryItem,
  ItemInputPayload,
  ItemOutputPayload,
  MovementPayload,
  OutputRecord,
  PrintCheckSession,
} from "./types";

// Local demo persistence only. Live deployments write through Apps Script.
const STORE_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(process.cwd(), ".data", "demo-store.json");

export class DataError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "DataError";
    this.status = status;
  }
}

let memoryStore: DemoStore | null = null;
let mutationQueue: Promise<unknown> = Promise.resolve();

function cloneStore(store: DemoStore): DemoStore {
  return JSON.parse(JSON.stringify(store)) as DemoStore;
}

async function persistStore(store: DemoStore): Promise<void> {
  store.updatedAt = new Date().toISOString();
  await mkdir(STORE_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.${process.pid}.tmp`;
  await writeFile(tempPath, JSON.stringify(store, null, 2), "utf8");
  await rename(tempPath, STORE_PATH);
}

async function readStoreFile(): Promise<DemoStore | null> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as DemoStore;
    if (parsed.version !== 1 || !Array.isArray(parsed.inventory)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function initializeStore(): Promise<DemoStore> {
  const existing = await readStoreFile();
  if (existing) return existing;

  let inventory: InventoryItem[] | undefined;
  try {
    const liveInventory = await readInventory();
    if (liveInventory.length > 0) inventory = liveInventory;
  } catch (error) {
    console.warn("Demo store is using bundled inventory seed:", error);
  }

  const store = createDemoStore(inventory);
  await persistStore(store);
  return store;
}

export async function getDemoStore(): Promise<DemoStore> {
  if (memoryStore) return memoryStore;
  memoryStore = await initializeStore();
  return memoryStore;
}

async function mutateDemoStore<T>(mutator: (store: DemoStore) => T): Promise<T> {
  const run = mutationQueue.then(async () => {
    const store = cloneStore(await getDemoStore());
    const result = mutator(store);
    await persistStore(store);
    memoryStore = store;
    return result;
  });
  mutationQueue = run.catch(() => undefined);
  return run;
}

export function isLiveMode(): boolean {
  return Boolean(APPS_SCRIPT_URL);
}

export async function getAppData(): Promise<AppData> {
  const now = new Date().toISOString();

  if (isLiveMode()) {
    try {
      const inventory = await readInventory();
      const [inputsResult, outputsResult, countsResult] = await Promise.allSettled([
        readInputs(),
        readOutputs(inventory),
        readCounts(),
      ]);
      const warnings: string[] = [];
      if (inputsResult.status === "rejected") warnings.push("ประวัติรับเข้าโหลดไม่ครบ");
      if (outputsResult.status === "rejected") warnings.push("ประวัติประกอบโหลดไม่ครบ");
      if (countsResult.status === "rejected") warnings.push("ประวัตินับสต็อกโหลดไม่ครบ");

      // The shared Input/Output tabs also contain legacy BEML records. The
      // hose store only shows movements for parts that exist in Inventory.
      const itemByAnyCode = new Map<string, InventoryItem>();
      inventory.forEach((item) => {
        [item.code, item.short, item.pn].filter(Boolean).forEach((key) => itemByAnyCode.set(key, item));
      });
      const inputs =
        inputsResult.status === "fulfilled"
          ? inputsResult.value
              .map((record) => {
                const item = itemByAnyCode.get(record.itemCode) || itemByAnyCode.get(record.itemShort);
                if (!item) return null;
                return {
                  ...record,
                  itemCode: item.code,
                  itemShort: item.short,
                  itemName: item.name,
                  unit: record.unit || item.unit,
                };
              })
              .filter((record): record is NonNullable<typeof record> => Boolean(record))
          : [];
      const outputs =
        outputsResult.status === "fulfilled"
          ? outputsResult.value.filter((record) => itemByAnyCode.has(record.hoseCode))
          : [];

      return {
        status: "success",
        inventory,
        inputs,
        outputs,
        counts: countsResult.status === "fulfilled" ? countsResult.value : [],
        meta: {
          mode: "live",
          isDemo: false,
          sheetUrl: SHEET_URL,
          sheetId: SHEET_ID,
          lastUpdated: now,
          warning: warnings.length ? warnings.join(" · ") : null,
          source: "google-sheet",
        },
      };
    } catch (error) {
      return {
        status: "success",
        inventory: [],
        inputs: [],
        outputs: [],
        counts: [],
        meta: {
          mode: "readonly",
          isDemo: false,
          sheetUrl: SHEET_URL,
          sheetId: SHEET_ID,
          lastUpdated: now,
          warning:
            error instanceof Error
              ? `เชื่อมต่อชีตไม่ได้ — ${error.message} ระบบจึงปิดการบันทึกชั่วคราว`
              : "เชื่อมต่อชีตไม่ได้ ระบบจึงปิดการบันทึกชั่วคราว",
          source: "google-sheet",
        },
      };
    }
  }

  const store = await getDemoStore();
  return {
    status: "success",
    inventory: store.inventory,
    inputs: [...store.inputs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    outputs: [...store.outputs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    counts: [...store.counts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
    meta: {
      mode: "demo",
      isDemo: true,
      sheetUrl: SHEET_URL,
      sheetId: SHEET_ID,
      lastUpdated: now,
      warning:
        "โหมดตัวอย่าง — การบันทึกถูกเก็บในเครื่องนี้ ยังไม่เขียนลง Google Sheet จนกว่าจะตั้งค่า Apps Script",
      source: "demo",
    },
  };
}

function requireText(value: unknown, label: string, max = 200): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new DataError(`กรุณากรอก${label}`);
  }
  const text = value.trim();
  if (text.length > max) throw new DataError(`${label}ยาวเกิน ${max} ตัวอักษร`);
  return text;
}

function requireNumber(value: unknown, label: string, options?: { min?: number; max?: number }): number {
  const parsed = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  if (!Number.isFinite(parsed)) throw new DataError(`${label}ไม่ถูกต้อง`);
  if (options?.min !== undefined && parsed < options.min) throw new DataError(`${label}ต้องไม่น้อยกว่า ${options.min}`);
  if (options?.max !== undefined && parsed > options.max) throw new DataError(`${label}ต้องไม่เกิน ${options.max}`);
  return parsed;
}

function dateFromInput(value: string): string {
  const date = new Date(`${value}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) throw new DataError("วันที่ไม่ถูกต้อง");
  return date.toISOString();
}

function nextSeq(records: Array<{ seq: number }>): number {
  return records.reduce((max, record) => Math.max(max, record.seq), 0) + 1;
}

function findItem(store: DemoStore, code: string): InventoryItem {
  const item = store.inventory.find((entry) => entry.code === code);
  if (!item) throw new DataError(`ไม่พบรายการรหัส ${code} ในคลัง`);
  return item;
}

function refreshItem(item: InventoryItem): void {
  item.status = statusFromBalance(item.balance, item.min);
  item.value = item.balance * item.price;
}

function applyInput(store: DemoStore, payload: ItemInputPayload): InputRecord {
  const recorder = requireText(payload.recorder, "ชื่อผู้บันทึก", 80);
  const qty = requireNumber(payload.qty, "จำนวนรับเข้า", { min: 0.0001, max: 1_000_000 });
  const unitPrice = requireNumber(payload.unitPrice, "ราคาต่อหน่วย", { min: 0, max: 100_000_000 });
  const item = findItem(store, payload.itemCode);
  const date = dateFromInput(payload.date);

  item.received += qty;
  item.balance += qty;
  if (unitPrice > 0) item.price = unitPrice;
  if (payload.po) item.po = payload.po;
  if (payload.vendor) item.shop = payload.vendor;
  refreshItem(item);

  const record: InputRecord = {
    id: randomUUID(),
    seq: nextSeq(store.inputs),
    date,
    itemCode: item.code,
    itemShort: item.short,
    itemName: item.name,
    qty,
    unit: item.unit,
    unitPrice,
    total: qty * unitPrice,
    recorder,
    po: payload.po || "",
    vendor: payload.vendor || "",
    note: payload.note || "",
    balanceAfter: item.balance,
    createdAt: new Date().toISOString(),
  };
  store.inputs.unshift(record);
  return record;
}

function applyOutput(store: DemoStore, payload: ItemOutputPayload): OutputRecord {
  const recorder = requireText(payload.recorder, "ชื่อผู้บันทึก", 80);
  const hose = findItem(store, payload.hoseCode);
  const hoseQty = requireNumber(payload.hoseQty, "ความยาว Hose", { min: 0.0001, max: 10_000 });
  const f1 = payload.fitting1Code ? findItem(store, payload.fitting1Code) : null;
  const f1Qty = payload.fitting1Code ? requireNumber(payload.fitting1Qty, "จำนวน Fitting 1", { min: 0.0001 }) : 0;
  const f2 = payload.fitting2Code ? findItem(store, payload.fitting2Code) : null;
  const f2Qty = payload.fitting2Code ? requireNumber(payload.fitting2Qty, "จำนวน Fitting 2", { min: 0.0001 }) : 0;
  const sleeve = payload.sleeveCode ? findItem(store, payload.sleeveCode) : null;
  const sleeveQty = payload.sleeveCode ? requireNumber(payload.sleeveQty, "จำนวน Sleeve", { min: 0.0001 }) : 0;
  const date = dateFromInput(payload.date);

  const deductions: Array<{ item: InventoryItem; qty: number; label: string }> = [
    { item: hose, qty: hoseQty, label: "Hose" },
  ];
  if (f1) deductions.push({ item: f1, qty: f1Qty, label: "Fitting 1" });
  if (f2) deductions.push({ item: f2, qty: f2Qty, label: "Fitting 2" });
  if (sleeve) deductions.push({ item: sleeve, qty: sleeveQty, label: "Sleeve" });

  for (const entry of deductions) {
    if (entry.item.balance < entry.qty) {
      throw new DataError(
        `${entry.label} ${entry.item.code} คงเหลือ ${entry.item.balance} ${entry.item.unit} — ไม่พอสำหรับ ${entry.qty}`,
      );
    }
  }

  for (const entry of deductions) {
    entry.item.issued += entry.qty;
    entry.item.balance -= entry.qty;
    refreshItem(entry.item);
  }

  const code =
    payload.code?.trim() ||
    buildAssemblyCode({
      date,
      hoseShort: hose.short,
      fitting1Short: f1?.short ?? "",
      fitting2Short: f2?.short ?? "",
      angle: payload.angle || "0",
    });

  const totalValue =
    hoseQty * hose.price +
    f1Qty * (f1?.price ?? 0) +
    f2Qty * (f2?.price ?? 0) +
    sleeveQty * (sleeve?.price ?? 0);

  const record: OutputRecord = {
    id: randomUUID(),
    seq: nextSeq(store.outputs),
    date,
    code,
    hoseCode: hose.code,
    hoseName: hose.name,
    hoseQty,
    hoseUnit: hose.unit,
    fitting1Code: f1?.code ?? "",
    fitting1Name: f1?.name ?? "",
    fitting1Qty: f1Qty,
    fitting2Code: f2?.code ?? "",
    fitting2Name: f2?.name ?? "",
    fitting2Qty: f2Qty,
    sleeveCode: sleeve?.code ?? "",
    sleeveName: sleeve?.name ?? "",
    sleeveQty,
    angle: payload.angle || "0",
    department: payload.department || "",
    workOrder: payload.workOrder || "",
    purpose: payload.purpose || "",
    note: payload.note || "",
    recorder,
    photoUrl: payload.photoDataUrl || "",
    totalValue,
    createdAt: new Date().toISOString(),
  };
  store.outputs.unshift(record);
  return record;
}

function applyCount(store: DemoStore, payload: Extract<MovementPayload, { type: "count" }>): PrintCheckSession {
  const recorder = requireText(payload.recorder, "ชื่อผู้บันทึก", 80);
  if (!Array.isArray(payload.lines) || payload.lines.length === 0) {
    throw new DataError("ยังไม่มีรายการที่นับ");
  }
  if (payload.lines.length > 500) throw new DataError("จำนวนรายการนับเกินขีดจำกัด");
  const date = dateFromInput(payload.date);
  const now = new Date().toISOString();

  const lines: CountLine[] = payload.lines.map((line) => {
    const item = findItem(store, line.code);
    const counted = requireNumber(line.counted, `จำนวนนับจริงของ ${line.code}`, { min: 0, max: 1_000_000 });
    return {
      code: item.code,
      name: item.name,
      system: item.system,
      bookBalance: item.balance,
      counted,
      difference: counted - item.balance,
      note: line.note || "",
    };
  });

  if (payload.adjust) {
    for (const line of lines) {
      const item = findItem(store, line.code);
      item.balance = line.counted ?? item.balance;
      refreshItem(item);
    }
  }

  const differences = lines.filter((line) => (line.difference ?? 0) !== 0);
  const session: PrintCheckSession = {
    id: randomUUID(),
    date,
    recorder,
    scope: payload.scope || "ทั้งหมด",
    adjust: Boolean(payload.adjust),
    note: payload.note || "",
    lines,
    countedCount: lines.length,
    differenceCount: differences.length,
    shortageCount: differences.filter((line) => (line.difference ?? 0) < 0).length,
    surplusCount: differences.filter((line) => (line.difference ?? 0) > 0).length,
    createdAt: now,
  };
  store.counts.unshift(session);
  return session;
}

function applyCreateItem(store: DemoStore, payload: CreateItemPayload): InventoryItem {
  const code = requireText(payload.code, "รหัส+Code", 80);
  requireText(payload.name, "รายการอะไหล่", 200);
  if (store.inventory.some((item) => item.code === code)) {
    throw new DataError(`มีรหัส ${code} อยู่แล้ว`);
  }
  const maxId = store.inventory.reduce((max, item) => Math.max(max, parseInt(item.id, 10) || 0), 0);
  const item: InventoryItem = {
    id: String(maxId + 1),
    code,
    short: payload.short?.trim() || code,
    pn: payload.pn?.trim() || code,
    name: payload.name.trim(),
    system: payload.system || "Fitting อื่น ๆ",
    unit: payload.unit || "ชิ้น",
    balance: 0,
    received: 0,
    issued: 0,
    price: requireNumber(payload.price ?? 0, "ราคาต่อหน่วย", { min: 0, max: 100_000_000 }),
    value: 0,
    min: requireNumber(payload.min ?? 0, "MIN", { min: 0, max: 1_000_000 }),
    max: requireNumber(payload.max ?? 0, "MAX", { min: 0, max: 1_000_000 }),
    action: "-",
    note: "",
    incoming: 0,
    po: "",
    shop: "",
    barcode: `https://barcode.tec-it.com/barcode.ashx?data=${encodeURIComponent(code)}&code=Code128&dpi=96&datasepator=`,
    image: "",
    location: payload.location?.trim() || "",
    status: "Out",
  };
  store.inventory.push(item);
  return item;
}

async function postToAppsScript(payload: MovementPayload): Promise<{ message: string; result?: Record<string, unknown> }> {
  if (!APPS_SCRIPT_URL) throw new DataError("ยังไม่ได้ตั้งค่า Google Apps Script", 503);
  if (!APPS_SCRIPT_TOKEN) {
    throw new DataError("ยังไม่ได้ตั้งค่า GOOGLE_APPS_SCRIPT_TOKEN สำหรับเขียนชีต", 503);
  }

  let response: Response;
  try {
    response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, token: APPS_SCRIPT_TOKEN }),
      redirect: "follow",
      cache: "no-store",
    });
  } catch (error) {
    throw new DataError(
      `เชื่อมต่อ Apps Script ไม่ได้ — ${error instanceof Error ? error.message : "เครือข่ายขัดข้อง"}`,
      502,
    );
  }

  const text = await response.text();
  if (text.trimStart().startsWith("<")) {
    throw new DataError(
      "Apps Script ตอบกลับเป็นหน้าเว็บ — ตรวจการ Deploy (Execute as: Me, Who has access: Anyone) และ URL",
      502,
    );
  }
  let data: { ok?: boolean; error?: string; message?: string; result?: Record<string, unknown> } | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new DataError("Apps Script ตอบกลับรูปแบบไม่ถูกต้อง", 502);
  }
  if (!data?.ok) {
    throw new DataError(data?.error || "Apps Script ปฏิเสธการบันทึก", 422);
  }
  return { message: data.message || "บันทึกลง Google Sheet แล้ว", result: data.result };
}

export async function recordMovement(payload: MovementPayload): Promise<{
  message: string;
  result?: Record<string, unknown>;
}> {
  if (!payload || typeof payload !== "object" || !("type" in payload)) {
    throw new DataError("คำขอไม่ถูกต้อง");
  }

  if (isLiveMode()) {
    const labels: Record<MovementPayload["type"], string> = {
      input: "บันทึกรับเข้าแล้ว",
      output: "บันทึกงานประกอบและตัดสต็อกแล้ว",
      count: "บันทึกผลนับสต็อกแล้ว",
      "create-item": "เพิ่มรายการใหม่แล้ว",
    };
    const response = await postToAppsScript(payload);
    return { message: response.message || labels[payload.type], result: response.result };
  }

  return mutateDemoStore((store) => {
    switch (payload.type) {
      case "input": {
        const record = applyInput(store, payload);
        return {
          message: `รับเข้า ${record.itemCode} จำนวน ${record.qty} ${record.unit} แล้ว`,
          result: { input: record, newBalance: record.balanceAfter },
        };
      }
      case "output": {
        const record = applyOutput(store, payload);
        return {
          message: `บันทึกงาน ${record.code} และตัดสต็อกแล้ว`,
          result: { output: record },
        };
      }
      case "count": {
        const session = applyCount(store, payload);
        return {
          message: `บันทึกนับสต็อก ${session.countedCount} รายการแล้ว`,
          result: { count: session },
        };
      }
      case "create-item": {
        const item = applyCreateItem(store, payload);
        return {
          message: `เพิ่มรายการ ${item.code} แล้ว`,
          result: { item },
        };
      }
      default:
        throw new DataError("ประเภทคำขอไม่ถูกต้อง");
    }
  });
}
