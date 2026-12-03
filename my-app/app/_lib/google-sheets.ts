import type {
  CountLine,
  InputRecord,
  InventoryItem,
  OutputRecord,
  PrintCheckSession,
  StockStatus,
} from "./types";
import { categorize, parseIncoming, statusFromBalance } from "./format";

const DEFAULT_SHEET_ID = "19GQvLhbseGOaCEvVRhnRP6dX2xTnYcumeDJiquIFdnM";

export const SHEET_ID = process.env.GOOGLE_HOSE_INVENTORY_SHEET_ID || DEFAULT_SHEET_ID;
export const INVENTORY_TAB = process.env.GOOGLE_HOSE_INVENTORY_SHEET_NAME || "Inventory";
export const INPUT_TAB = process.env.GOOGLE_HOSE_INPUT_SHEET_NAME || "Input";
export const OUTPUT_TAB = process.env.GOOGLE_HOSE_OUTPUT_SHEET_NAME || "Output";
export const COUNT_TAB = process.env.GOOGLE_HOSE_COUNT_SHEET_NAME || "PrintCheckSessions";
export const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;
export const APPS_SCRIPT_URL = process.env.GOOGLE_APPS_SCRIPT_URL || "";
export const APPS_SCRIPT_TOKEN = process.env.GOOGLE_APPS_SCRIPT_TOKEN || "";

const noStore = { cache: "no-store" as RequestCache };

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export async function fetchSheetCsv(tab: string): Promise<string[][]> {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}&_=${Date.now()}`;
  const response = await fetch(url, noStore);
  if (!response.ok) {
    throw new Error(`อ่านแท็บ “${tab}” ไม่สำเร็จ (HTTP ${response.status})`);
  }
  const text = await response.text();
  if (text.trimStart().startsWith("<")) {
    throw new Error(`อ่านแท็บ “${tab}” ไม่ได้ — ตรวจสิทธิ์แชร์ชีต (Anyone with the link) หรือชื่อแท็บ`);
  }
  if (!text.trim()) return [];
  return parseCsv(text);
}

function headerIndex(headers: string[], ...names: string[]): number {
  for (const name of names) {
    const index = headers.indexOf(name);
    if (index !== -1) return index;
  }
  return -1;
}

function cell(row: string[], index: number): string {
  return index === -1 ? "" : String(row[index] ?? "").trim();
}

function num(value: unknown): number {
  const parsed = parseFloat(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseSheetDate(value: string): string {
  const text = String(value ?? "").trim();
  if (!text) return new Date().toISOString();

  const match = text.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (match) {
    let year = Number(match[3]);
    if (year > 2400) year -= 543;
    const month = Number(match[2]);
    const day = Number(match[1]);
    const hour = Number(match[4] ?? 12);
    const minute = Number(match[5] ?? 0);
    const second = Number(match[6] ?? 0);
    return new Date(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}+07:00`,
    ).toISOString();
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function sheetImageUrl(value: string, kind: "inventory" | "output"): string {
  const text = String(value ?? "").trim();
  if (/^https?:\/\//i.test(text) || text.startsWith("data:image/")) return text;
  if (!text) return "";
  const file = text.replace(/\\/g, "/").split("/").pop() || "";
  if (!file) return "";
  const base = file.replace(/\.[^.]+$/, "");
  return `/${kind === "inventory" ? "inventory-images" : "output-images"}/${encodeURIComponent(base)}.webp`;
}

export function normalizeInventoryRows(raw: string[][]): InventoryItem[] {
  if (raw.length < 2) return [];
  const headers = raw[0].map((header) => header.trim());
  const idx = {
    id: headerIndex(headers, "IDinv", "ID", "id"),
    code: headerIndex(headers, "รหัส+Code", "รหัส/Code", "Code"),
    short: headerIndex(headers, "รหัส"),
    pn: headerIndex(headers, "รหัส/Code", "P/N"),
    name: headerIndex(headers, "รายการ", "รายการอะไหล่"),
    system: headerIndex(headers, "ระบบ", "หมวด"),
    unit: headerIndex(headers, "หน่วยนับ"),
    received: headerIndex(headers, "จำนวนรับเข้า"),
    issued: headerIndex(headers, "จำนวนเบิกออก"),
    balance: headerIndex(headers, "จำนวนคงเหลือ"),
    price: headerIndex(headers, "ราคาต่อหน่วย", "ราคาต่อหน่วย (บาท)"),
    value: headerIndex(headers, "มูลค่ารวม"),
    max: headerIndex(headers, "MAX"),
    min: headerIndex(headers, "MIN"),
    action: headerIndex(headers, "การดำเนินการ"),
    note: headerIndex(headers, "หมายเหตุ"),
    barcode: headerIndex(headers, "Bar_code", "Barcode"),
    image: headerIndex(headers, "Picture", "รูปภาพสินค้า"),
    location: headerIndex(headers, "ที่ตั้ง/จัดเก็บ", "ที่ตั้ง"),
  };

  if (idx.code === -1 || idx.name === -1) {
    throw new Error("โครงสร้างแท็บ Inventory ไม่ตรงกับที่ระบบต้องการ (ไม่พบคอลัมน์ รหัส+Code / รายการ)");
  }

  const items: InventoryItem[] = [];
  raw.slice(1).forEach((row, index) => {
    const code = cell(row, idx.code) || cell(row, idx.pn);
    const name = cell(row, idx.name);
    if (!code && !name) return;

    const balance = num(cell(row, idx.balance));
    const min = num(cell(row, idx.min));
    const price = num(cell(row, idx.price));
    const note = cell(row, idx.note);
    const action = cell(row, idx.action);
    const system = cell(row, idx.system) || categorize(name);
    const id = cell(row, idx.id) || `inv-${index + 1}`;

    items.push({
      id,
      code: code || "-",
      short: cell(row, idx.short) || code || "-",
      pn: cell(row, idx.pn) || "-",
      name: name || "-",
      system,
      unit: cell(row, idx.unit) || "ชิ้น",
      balance,
      received: num(cell(row, idx.received)),
      issued: num(cell(row, idx.issued)),
      price,
      value: num(cell(row, idx.value)) || balance * price,
      min,
      max: num(cell(row, idx.max)),
      action: action || "-",
      note,
      incoming: parseIncoming(note || action),
      po: "",
      shop: "",
      barcode: cell(row, idx.barcode),
      image: sheetImageUrl(cell(row, idx.image), "inventory"),
      location: cell(row, idx.location),
      status: statusFromBalance(balance, min),
    });
  });

  return items;
}

export async function readInventory(): Promise<InventoryItem[]> {
  return normalizeInventoryRows(await fetchSheetCsv(INVENTORY_TAB));
}

export async function readInputs(limit = 160): Promise<InputRecord[]> {
  const raw = await fetchSheetCsv(INPUT_TAB);
  if (raw.length < 2) return [];
  const headers = raw[0].map((header) => header.trim());
  const idx = {
    id: headerIndex(headers, "ลำดับที่", "id"),
    date: headerIndex(headers, "วัน/เดือน/ปี และเวลาที่บันทึก", "วันที่", "วัน/เดือน/ปี"),
    code: headerIndex(headers, "รหัส/Code", "รหัส+Code", "รหัส"),
    pn: headerIndex(headers, "P/N", "รหัส/Code"),
    name: headerIndex(headers, "รายการอะไหล่", "รายการ"),
    qty: headerIndex(headers, "จำนวนรับเข้า"),
    unit: headerIndex(headers, "หน่วยนับ"),
    price: headerIndex(headers, "ราคาต่อหน่วย (บาท)", "ราคาต่อหน่วย"),
    total: headerIndex(headers, "ราคารวม (บาท)", "ราคารวม"),
    recorder: headerIndex(headers, "ผู้บันทึก"),
    po: headerIndex(headers, "PO ล่าสุด", "PO"),
    vendor: headerIndex(headers, "ร้าน", "ผู้ขาย"),
    balance: headerIndex(headers, "จำนวนคงเหลือ"),
  };

  const records = raw
    .slice(1)
    .map((row, index) => {
      const itemCode = cell(row, idx.code);
      const name = cell(row, idx.name);
      if (!itemCode && !name) return null;
      const date = parseSheetDate(cell(row, idx.date));
      return {
        id: cell(row, idx.id) || `in-${index + 1}`,
        seq: index + 1,
        date,
        itemCode: itemCode || cell(row, idx.pn) || "-",
        itemShort: itemCode || "-",
        itemName: name || "-",
        qty: num(cell(row, idx.qty)),
        unit: cell(row, idx.unit) || "ชิ้น",
        unitPrice: num(cell(row, idx.price)),
        total: num(cell(row, idx.total)),
        recorder: cell(row, idx.recorder) || "—",
        po: cell(row, idx.po),
        vendor: cell(row, idx.vendor),
        note: "",
        balanceAfter: num(cell(row, idx.balance)),
        createdAt: date,
      } satisfies InputRecord;
    })
    .filter((record): record is InputRecord => Boolean(record));

  return records
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}

function nameMap(inventory: InventoryItem[]): Map<string, InventoryItem> {
  const map = new Map<string, InventoryItem>();
  for (const item of inventory) {
    map.set(item.code, item);
    if (item.pn) map.set(item.pn, item);
    if (item.short) map.set(item.short, item);
  }
  return map;
}

export async function readOutputs(inventory: InventoryItem[]): Promise<OutputRecord[]> {
  const raw = await fetchSheetCsv(OUTPUT_TAB);
  if (raw.length < 2) return [];
  const headers = raw[0].map((header) => header.trim());
  const idx = {
    id: headerIndex(headers, "idOder", "idOrder", "ID"),
    date: headerIndex(headers, "วันที่ผลิต", "วันที่"),
    code: headerIndex(headers, "Code", "รหัส"),
    hose: headerIndex(headers, "Hose/M", "Hose"),
    hoseQty: headerIndex(headers, "จำนวนH"),
    f1: headerIndex(headers, "FITTING 1"),
    f1Qty: headerIndex(headers, "จำนวนF1"),
    f2: headerIndex(headers, "FITTING 2"),
    f2Qty: headerIndex(headers, "จำนวนF2"),
    sleeve: headerIndex(headers, "SleeveNo", "Sleeve"),
    sleeveQty: headerIndex(headers, "จำนวนS"),
    angle: headerIndex(headers, "องศา"),
    picture: headerIndex(headers, "Picture"),
    note: headerIndex(headers, "หมายเหตุ"),
    workOrder: headerIndex(headers, "W/O"),
    department: headerIndex(headers, "แผนก"),
    purpose: headerIndex(headers, "เบิกใช้งาน"),
    recorder: headerIndex(headers, "ผู้บันทึก", "ผู้ทำรายการ"),
    createdAt: headerIndex(headers, "createdAt", "วันที่บันทึก"),
  };
  const lookup = nameMap(inventory);

  const records = raw
    .slice(1)
    .map((row, index) => {
      const hoseCode = cell(row, idx.hose);
      const code = cell(row, idx.code);
      if (!hoseCode && !code) return null;
      const date = parseSheetDate(cell(row, idx.date));
      const hose = lookup.get(hoseCode);
      const f1 = lookup.get(cell(row, idx.f1));
      const f2 = lookup.get(cell(row, idx.f2));
      const sleeve = lookup.get(cell(row, idx.sleeve));
      const hoseQty = num(cell(row, idx.hoseQty));
      const f1Qty = num(cell(row, idx.f1Qty));
      const f2Qty = num(cell(row, idx.f2Qty));
      const sleeveQty = num(cell(row, idx.sleeveQty));
      const totalValue =
        hoseQty * (hose?.price ?? 0) +
        f1Qty * (f1?.price ?? 0) +
        f2Qty * (f2?.price ?? 0) +
        sleeveQty * (sleeve?.price ?? 0);

      return {
        id: cell(row, idx.id) || `out-${index + 1}`,
        seq: index + 1,
        date,
        code: code || "-",
        hoseCode: hoseCode || "-",
        hoseName: hose?.name ?? hoseCode ?? "-",
        hoseQty,
        hoseUnit: hose?.unit ?? "เมตร",
        fitting1Code: cell(row, idx.f1),
        fitting1Name: f1?.name ?? cell(row, idx.f1),
        fitting1Qty: f1Qty,
        fitting2Code: cell(row, idx.f2),
        fitting2Name: f2?.name ?? cell(row, idx.f2),
        fitting2Qty: f2Qty,
        sleeveCode: cell(row, idx.sleeve),
        sleeveName: sleeve?.name ?? cell(row, idx.sleeve),
        sleeveQty,
        angle: cell(row, idx.angle) || "0",
        department: cell(row, idx.department),
        workOrder: cell(row, idx.workOrder),
        purpose: cell(row, idx.purpose),
        note: cell(row, idx.note),
        recorder: cell(row, idx.recorder),
        photoUrl: sheetImageUrl(cell(row, idx.picture), "output"),
        totalValue,
        createdAt: cell(row, idx.createdAt) ? parseSheetDate(cell(row, idx.createdAt)) : date,
      } satisfies OutputRecord;
    })
    .filter((record): record is OutputRecord => Boolean(record));

  return records.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function readCounts(): Promise<PrintCheckSession[]> {
  let raw: string[][];
  try {
    raw = await fetchSheetCsv(COUNT_TAB);
  } catch {
    return [];
  }
  if (raw.length < 2) return [];
  const headers = raw[0].map((header) => header.trim());
  if (!headers.includes("sessionId") || !headers.includes("Code")) return [];
  const idx = {
    session: headerIndex(headers, "sessionId"),
    date: headerIndex(headers, "วันที่"),
    recorder: headerIndex(headers, "ผู้บันทึก"),
    scope: headerIndex(headers, "รอบ"),
    code: headerIndex(headers, "Code"),
    name: headerIndex(headers, "รายการ"),
    system: headerIndex(headers, "ระบบ"),
    book: headerIndex(headers, "คงเหลือในระบบ"),
    counted: headerIndex(headers, "นับจริง"),
    difference: headerIndex(headers, "ผลต่าง"),
    lineNote: headerIndex(headers, "หมายเหตุ"),
    adjust: headerIndex(headers, "ปรับสต็อก"),
    sessionNote: headerIndex(headers, "หมายเหตุรอบ"),
    createdAt: headerIndex(headers, "createdAt"),
  };

  const sessions = new Map<string, PrintCheckSession>();
  raw.slice(1).forEach((row) => {
    const sessionId = cell(row, idx.session);
    const code = cell(row, idx.code);
    if (!sessionId || !code) return;
    const line: CountLine = {
      code,
      name: cell(row, idx.name),
      system: cell(row, idx.system),
      bookBalance: num(cell(row, idx.book)),
      counted: cell(row, idx.counted) === "" ? null : num(cell(row, idx.counted)),
      difference: cell(row, idx.difference) === "" ? null : num(cell(row, idx.difference)),
      note: cell(row, idx.lineNote),
    };
    const existing = sessions.get(sessionId);
    if (existing) {
      existing.lines.push(line);
      return;
    }
    sessions.set(sessionId, {
      id: sessionId,
      date: parseSheetDate(cell(row, idx.date)),
      recorder: cell(row, idx.recorder) || "—",
      scope: cell(row, idx.scope) || "ทั้งหมด",
      adjust: /^(true|yes|1|ใช่)$/i.test(cell(row, idx.adjust)),
      note: cell(row, idx.sessionNote),
      lines: [line],
      countedCount: 0,
      differenceCount: 0,
      shortageCount: 0,
      surplusCount: 0,
      createdAt: parseSheetDate(cell(row, idx.createdAt) || cell(row, idx.date)),
    });
  });

  return [...sessions.values()]
    .map((session) => {
      const counted = session.lines.filter((line) => line.counted !== null);
      return {
        ...session,
        countedCount: counted.length,
        differenceCount: counted.filter((line) => (line.difference ?? 0) !== 0).length,
        shortageCount: counted.filter((line) => (line.difference ?? 0) < 0).length,
        surplusCount: counted.filter((line) => (line.difference ?? 0) > 0).length,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function statusDescription(status: StockStatus): string {
  if (status === "Normal") return "คงเหลืออยู่ในเกณฑ์";
  if (status === "Low") return "ต่ำกว่า MIN";
  return "ไม่เหลือในระบบ";
}
