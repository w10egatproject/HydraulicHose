import seedInventory from "./seed-inventory.json";
import { buildAssemblyCode, statusFromBalance } from "./format";
import type { CountLine, InputRecord, InventoryItem, OutputRecord, PrintCheckSession } from "./types";

export interface DemoStore {
  version: 1;
  inventory: InventoryItem[];
  inputs: InputRecord[];
  outputs: OutputRecord[];
  counts: PrintCheckSession[];
  createdAt: string;
  updatedAt: string;
}

function validSeedInventory(): InventoryItem[] {
  return (seedInventory as InventoryItem[]).map((item) => ({
    ...item,
    status: statusFromBalance(item.balance, item.min),
  }));
}

export const bundledInventory = validSeedInventory();

function isoDaysAgo(days: number, hour = 9, minute = 30): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function findItem(inventory: InventoryItem[], code: string): InventoryItem | undefined {
  return inventory.find((item) => item.code === code);
}

function makeInput(
  inventory: InventoryItem[],
  seed: {
    code: string;
    qty: number;
    price?: number;
    daysAgo: number;
    recorder: string;
    po: string;
    vendor: string;
    note: string;
  },
  seq: number,
): InputRecord | null {
  const item = findItem(inventory, seed.code);
  if (!item) return null;
  const date = isoDaysAgo(seed.daysAgo, 8 + seq, 15);
  const unitPrice = seed.price ?? item.price;
  return {
    id: `demo-input-${seq}`,
    seq,
    date,
    itemCode: item.code,
    itemShort: item.short,
    itemName: item.name,
    qty: seed.qty,
    unit: item.unit,
    unitPrice,
    total: seed.qty * unitPrice,
    recorder: seed.recorder,
    po: seed.po,
    vendor: seed.vendor,
    note: seed.note,
    balanceAfter: item.balance,
    createdAt: date,
  };
}

function makeOutput(
  inventory: InventoryItem[],
  seed: {
    hose: string;
    hoseQty: number;
    f1: string;
    f1Qty: number;
    f2?: string;
    f2Qty?: number;
    sleeve: string;
    sleeveQty: number;
    angle: string;
    department: string;
    workOrder: string;
    purpose: string;
    daysAgo: number;
    recorder: string;
    note?: string;
  },
  seq: number,
): OutputRecord | null {
  const hose = findItem(inventory, seed.hose);
  const f1 = findItem(inventory, seed.f1);
  const f2 = seed.f2 ? findItem(inventory, seed.f2) : undefined;
  const sleeve = findItem(inventory, seed.sleeve);
  if (!hose || !f1 || !sleeve) return null;
  const date = isoDaysAgo(seed.daysAgo, 10 + seq, 20);
  const code = buildAssemblyCode({
    date,
    hoseShort: hose.short,
    fitting1Short: f1.short,
    fitting2Short: f2?.short ?? "",
    angle: seed.angle,
  });
  const totalValue =
    seed.hoseQty * hose.price +
    seed.f1Qty * f1.price +
    (seed.f2Qty ?? 0) * (f2?.price ?? 0) +
    seed.sleeveQty * sleeve.price;
  return {
    id: `demo-output-${seq}`,
    seq,
    date,
    code,
    hoseCode: hose.code,
    hoseName: hose.name,
    hoseQty: seed.hoseQty,
    hoseUnit: hose.unit,
    fitting1Code: f1.code,
    fitting1Name: f1.name,
    fitting1Qty: seed.f1Qty,
    fitting2Code: f2?.code ?? "",
    fitting2Name: f2?.name ?? "",
    fitting2Qty: seed.f2Qty ?? 0,
    sleeveCode: sleeve.code,
    sleeveName: sleeve.name,
    sleeveQty: seed.sleeveQty,
    angle: seed.angle,
    department: seed.department,
    workOrder: seed.workOrder,
    purpose: seed.purpose,
    note: seed.note ?? "",
    recorder: seed.recorder,
    photoUrl: "",
    totalValue,
    createdAt: date,
  };
}

function makeCountSession(inventory: InventoryItem[], daysAgo: number, recorder: string): PrintCheckSession {
  const date = isoDaysAgo(daysAgo, 15, 40);
  const targets = inventory.filter((item) =>
    ["Hose (สายไฮดรอลิก)", "Sleeve (ปลอกย้ำ)", "Fitting JIC", "Fitting SAE Flange"].includes(item.system),
  );
  const sample = targets.slice(0, 10);
  const lines: CountLine[] = sample.map((item, index) => {
    const delta = index === 2 ? -2 : index === 5 ? 1 : index === 8 ? -4 : 0;
    const counted = Math.max(0, item.balance + delta);
    return {
      code: item.code,
      name: item.name,
      system: item.system,
      bookBalance: item.balance,
      counted,
      difference: counted - item.balance,
      note: delta !== 0 ? "นับซ้ำแล้ว" : "",
    };
  });
  const differences = lines.filter((line) => (line.difference ?? 0) !== 0);
  return {
    id: `demo-count-${daysAgo}`,
    date,
    recorder,
    scope: "ตัวอย่าง 10 รายการ",
    adjust: false,
    note: "รอบนับตัวอย่าง — ยังไม่ปรับยอดคงเหลือ",
    lines,
    countedCount: lines.length,
    differenceCount: differences.length,
    shortageCount: differences.filter((line) => (line.difference ?? 0) < 0).length,
    surplusCount: differences.filter((line) => (line.difference ?? 0) > 0).length,
    createdAt: date,
  };
}

export function createDemoStore(inventory: InventoryItem[] = bundledInventory): DemoStore {
  const items = inventory.map((item) => ({ ...item, status: statusFromBalance(item.balance, item.min) }));
  const now = new Date().toISOString();

  const inputs = [
    makeInput(
      items,
      {
        code: "M6/GBS660",
        qty: 10,
        price: 51,
        daysAgo: 0,
        recorder: "ศักดิ์สิทธิ์",
        po: "PO-69/1124",
        vendor: "ร้านไฮดรอลิคเซอร์วิส",
        note: "รับเข้าตามใบส่งของ",
      },
      1,
    ),
    makeInput(
      items,
      {
        code: "P416P10/GMMN416P100",
        qty: 20,
        price: 52,
        daysAgo: 1,
        recorder: "อิทธิพล",
        po: "PO-69/1121",
        vendor: "บีเอ็มแอล ซัพพลาย",
        note: "",
      },
      2,
    ),
    makeInput(
      items,
      {
        code: "Q618P12/GMMN618P1245",
        qty: 12,
        price: 72,
        daysAgo: 2,
        recorder: "เบญจมาศ",
        po: "PO-69/1118",
        vendor: "บีเอ็มแอล ซัพพลาย",
        note: "ของมาแทนรายการที่ขาด",
      },
      3,
    ),
    makeInput(
      items,
      {
        code: "S12/MS08",
        qty: 60,
        price: 0,
        daysAgo: 3,
        recorder: "ศักดิ์สิทธิ์",
        po: "PO-69/1112",
        vendor: "ร้านไฮดรอลิคเซอร์วิส",
        note: "",
      },
      4,
    ),
  ].filter((record): record is InputRecord => Boolean(record));

  const outputs = [
    makeOutput(
      items,
      {
        hose: "4M/H4m",
        hoseQty: 1,
        f1: "B4/GJS445",
        f1Qty: 2,
        sleeve: "S1/BR04",
        sleeveQty: 2,
        angle: "45",
        department: "หบต",
        workOrder: "W14-1124",
        purpose: "W14เบิกทำงาน",
        daysAgo: 0,
        recorder: "ศักดิ์สิทธิ์",
        note: "ประกอบหน้าเครื่อง",
      },
      1,
    ),
    makeOutput(
      items,
      {
        hose: "20H/H20h",
        hoseQty: 3,
        f1: "A20/GJS200",
        f1Qty: 1,
        f2: "C20/GJS2090",
        f2Qty: 1,
        sleeve: "S16/MS20",
        sleeveQty: 2,
        angle: "0",
        department: "หบย",
        workOrder: "W14-1122",
        purpose: "W14เบิกทำงาน",
        daysAgo: 0,
        recorder: "อิทธิพล",
        note: "",
      },
      2,
    ),
    makeOutput(
      items,
      {
        hose: "16H/H16h",
        hoseQty: 4,
        f1: "A16/GJS160",
        f1Qty: 4,
        sleeve: "S15/MS16",
        sleeveQty: 4,
        angle: "0",
        department: "หบต",
        workOrder: "W14-1120",
        purpose: "W14เบิกทำงาน",
        daysAgo: 1,
        recorder: "ศักดิ์สิทธิ์",
        note: "",
      },
      3,
    ),
    makeOutput(
      items,
      {
        hose: "8M/H8m",
        hoseQty: 3,
        f1: "A8/GJS80",
        f1Qty: 3,
        sleeve: "S3/BR08",
        sleeveQty: 6,
        angle: "45",
        department: "เจาะสำรวจ",
        workOrder: "W14-1117",
        purpose: "W14เบิกทำงาน",
        daysAgo: 2,
        recorder: "เบญจมาศ",
        note: "งานภาคสนาม",
      },
      4,
    ),
    makeOutput(
      items,
      {
        hose: "12M/H12m",
        hoseQty: 2,
        f1: "E12/GSA120",
        f1Qty: 2,
        f2: "F12/GSA1245",
        f2Qty: 2,
        sleeve: "S5/BR12",
        sleeveQty: 4,
        angle: "90",
        department: "หบย-ช",
        workOrder: "W14-1111",
        purpose: "W14เบิกทำงาน",
        daysAgo: 3,
        recorder: "อิทธิพล",
        note: "",
      },
      5,
    ),
  ].filter((record): record is OutputRecord => Boolean(record));

  const counts = [makeCountSession(items, 4, "ศักดิ์สิทธิ์")];

  return {
    version: 1,
    inventory: items,
    inputs,
    outputs,
    counts,
    createdAt: now,
    updatedAt: now,
  };
}
