export type StockStatus = "Normal" | "Low" | "Out";

export type AppMode = "live" | "demo" | "readonly";

export type ViewKey = "dashboard" | "input" | "output" | "inventory" | "printcheck";

export interface InventoryItem {
  id: string;
  code: string;
  short: string;
  pn: string;
  name: string;
  system: string;
  unit: string;
  balance: number;
  received: number;
  issued: number;
  price: number;
  value: number;
  min: number;
  max: number;
  action: string;
  note: string;
  incoming: number;
  po: string;
  shop: string;
  barcode: string;
  image: string;
  location: string;
  status: StockStatus;
}

export interface InputRecord {
  id: string;
  seq: number;
  date: string;
  itemCode: string;
  itemShort: string;
  itemName: string;
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
  recorder: string;
  po: string;
  vendor: string;
  note: string;
  balanceAfter: number;
  createdAt: string;
}

export interface OutputRecord {
  id: string;
  seq: number;
  date: string;
  code: string;
  hoseCode: string;
  hoseName: string;
  hoseQty: number;
  hoseUnit: string;
  fitting1Code: string;
  fitting1Name: string;
  fitting1Qty: number;
  fitting2Code: string;
  fitting2Name: string;
  fitting2Qty: number;
  sleeveCode: string;
  sleeveName: string;
  sleeveQty: number;
  angle: string;
  department: string;
  workOrder: string;
  purpose: string;
  note: string;
  recorder: string;
  photoUrl: string;
  totalValue: number;
  createdAt: string;
}

export interface CountLine {
  code: string;
  name: string;
  system: string;
  bookBalance: number;
  counted: number | null;
  difference: number | null;
  note: string;
}

export interface PrintCheckSession {
  id: string;
  date: string;
  recorder: string;
  scope: string;
  adjust: boolean;
  note: string;
  lines: CountLine[];
  countedCount: number;
  differenceCount: number;
  shortageCount: number;
  surplusCount: number;
  createdAt: string;
}

export interface AppMeta {
  mode: AppMode;
  isDemo: boolean;
  sheetUrl: string;
  sheetId: string;
  lastUpdated: string;
  warning: string | null;
  source: "demo" | "google-sheet" | "apps-script";
}

export interface AppData {
  status: "success";
  inventory: InventoryItem[];
  inputs: InputRecord[];
  outputs: OutputRecord[];
  counts: PrintCheckSession[];
  meta: AppMeta;
}

export interface ItemInputPayload {
  type: "input";
  date: string;
  itemCode: string;
  qty: number;
  unitPrice: number;
  po: string;
  vendor: string;
  note: string;
  recorder: string;
}

export interface ItemOutputPayload {
  type: "output";
  date: string;
  code: string;
  hoseCode: string;
  hoseQty: number;
  fitting1Code: string;
  fitting1Qty: number;
  fitting2Code: string;
  fitting2Qty: number;
  sleeveCode: string;
  sleeveQty: number;
  angle: string;
  department: string;
  workOrder: string;
  purpose: string;
  note: string;
  recorder: string;
  photoDataUrl: string;
}

export interface CountPayload {
  type: "count";
  date: string;
  recorder: string;
  scope: string;
  adjust: boolean;
  note: string;
  lines: Array<{ code: string; counted: number; note: string }>;
}

export interface CreateItemPayload {
  type: "create-item";
  code: string;
  short: string;
  pn: string;
  name: string;
  system: string;
  unit: string;
  min: number;
  max: number;
  price: number;
  location: string;
}

export type MovementPayload =
  | ItemInputPayload
  | ItemOutputPayload
  | CountPayload
  | CreateItemPayload;

export interface MovementResponse {
  status: "success";
  message: string;
  result?: {
    newBalance?: number;
    output?: OutputRecord;
    input?: InputRecord;
    count?: PrintCheckSession;
    item?: InventoryItem;
  };
}
