import type { InventoryItem, StockStatus } from "./types";

export const THAI_LOCALE = "th-TH";
export const THAI_TIME_ZONE = "Asia/Bangkok";

const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
});

const moneyFormatter = new Intl.NumberFormat("th-TH", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return numberFormatter.format(value);
}

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return moneyFormatter.format(value);
}

export function thaiDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: THAI_TIME_ZONE,
  }).format(date);
}

export function thaiDateShort(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    day: "2-digit",
    month: "short",
    timeZone: THAI_TIME_ZONE,
  }).format(date);
}

export function thaiDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: THAI_TIME_ZONE,
  }).format(date);
}

export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return "—";
  const minute = 60_000;
  const hour = 60 * minute;
  if (diff < minute) return "เมื่อสักครู่";
  if (diff < hour) return `${Math.floor(diff / minute)} นาทีที่แล้ว`;
  if (diff < 8 * hour) return `${Math.floor(diff / hour)} ชั่วโมงที่แล้ว`;
  return thaiDateTime(date);
}

export function todayInputValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function dateInputValue(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return todayInputValue();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export function statusLabel(status: StockStatus): string {
  if (status === "Normal") return "ปกติ";
  if (status === "Low") return "ใกล้หมด";
  return "หมด";
}

export function statusFromBalance(balance: number, min: number): StockStatus {
  if (balance <= 0) return "Out";
  return balance < min ? "Low" : "Normal";
}

export function categorize(name: string): string {
  const n = name.toUpperCase();
  if (/HOSE SIZE/.test(n)) return "Hose (สายไฮดรอลิก)";
  if (/SLEEVE|FERRULE/.test(n)) return "Sleeve (ปลอกย้ำ)";
  if (/KOBELCO/.test(n)) return "Fitting KOBELCO";
  if (/JIC|\bGJS/.test(n)) return "Fitting JIC";
  if (/SAE|GSA|GMMN|GORS/.test(n)) return "Fitting SAE Flange";
  if (/BSPP|GBS/.test(n)) return "Fitting BSPP";
  return "Fitting อื่น ๆ";
}

export function isHose(item: InventoryItem): boolean {
  return item.system.startsWith("Hose");
}

export function isSleeve(item: InventoryItem): boolean {
  return item.system.startsWith("Sleeve");
}

export function isFitting(item: InventoryItem): boolean {
  return item.system.startsWith("Fitting");
}

export function parseIncoming(text: string): number {
  const match = String(text).match(/รอ\s*ส่ง(?:ของ)?\s*([\d,]+(?:\.\d+)?)/);
  return match ? parseFloat(match[1].replace(/,/g, "")) || 0 : 0;
}

export function barcodeUrl(code: string, provided?: string): string {
  if (provided && /^https?:\/\//.test(provided)) return provided;
  return `https://barcode.tec-it.com/barcode.ashx?data=${encodeURIComponent(code)}&code=Code128&dpi=96&datasepator=`;
}

export function fittingToken(short: string): string {
  const letters = short.match(/^[A-Za-z]+/);
  if (letters) return letters[0].toUpperCase();
  return short.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();
}

export function buildAssemblyCode(input: {
  date: string;
  hoseShort: string;
  fitting1Short: string;
  fitting2Short: string;
  angle: string;
}): string {
  const date = input.date ? new Date(input.date) : new Date();
  const day = String(Number.isNaN(date.getTime()) ? new Date().getDate() : date.getDate()).padStart(2, "0");
  const hose = input.hoseShort || "—";
  const f1 = input.fitting1Short ? fittingToken(input.fitting1Short) : "";
  const f2 = input.fitting2Short ? fittingToken(input.fitting2Short) : "";
  const angle = input.angle || "0";
  return `${day} ${hose} ${f1} ${f2} ${angle}`.replace(/\s{2,}/g, " ").trim();
}

export function numeric(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = parseFloat(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}
