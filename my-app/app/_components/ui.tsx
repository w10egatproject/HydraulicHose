"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { InventoryItem, StockStatus } from "../_lib/types";
import { cx, formatNumber, statusLabel } from "../_lib/format";

export function StatusBadge({ status, compact = false }: { status: StockStatus; compact?: boolean }) {
  const cls =
    status === "Normal" ? "badge-normal" : status === "Low" ? "badge-low" : "badge-out";
  return (
    <span className={cx("badge", cls, compact && "badge-compact")}>
      <span className="badge-dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

export function SystemTag({ system }: { system: string }) {
  const label = system
    .replace(" (สายไฮดรอลิก)", "")
    .replace(" (ปลอกย้ำ)", "")
    .replace("Fitting ", "");
  return <span className="tag-system">{label}</span>;
}

export function PageHead({
  title,
  description,
  actions,
  meta,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div className="min-w-0">
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
        {meta ? <div className="page-head-meta">{meta}</div> : null}
      </div>
      {actions ? <div className="page-head-actions">{actions}</div> : null}
    </div>
  );
}

export function PanelHead({
  title,
  subtitle,
  actions,
  id,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  id?: string;
}) {
  return (
    <div className="panel-head">
      <div className="min-w-0">
        <h2 id={id}>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="panel-head-actions">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon = "fa-inbox",
  title,
  description,
  action,
  compact = false,
}: {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cx("empty-state", compact && "empty-state-compact")}>
      <span className="empty-icon" aria-hidden="true">
        <i className={`fa-solid ${icon}`} />
      </span>
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  autoFocus = false,
  shortcutHint = false,
  className,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  autoFocus?: boolean;
  shortcutHint?: boolean;
  className?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <label className={cx("search-field", className)}>
      <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        type="search"
        autoComplete="off"
      />
      {shortcutHint ? <kbd>/</kbd> : null}
    </label>
  );
}

export interface MovementReceiptLine {
  code: string;
  name: string;
  qty: number;
  unit: string;
  before: number | null;
  after: number | null;
  direction: "in" | "out";
}

export function MovementReceipt({
  title,
  reference,
  timestamp,
  recorder,
  lines,
  tone = "in",
  actions,
}: {
  title: string;
  reference: string;
  timestamp: string;
  recorder: string;
  lines: MovementReceiptLine[];
  tone?: "in" | "out";
  actions?: ReactNode;
}) {
  const receiptRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const receipt = receiptRef.current;
    if (!receipt) return;
    const rect = receipt.getBoundingClientRect();
    const headerHeight =
      document.querySelector<HTMLElement>(".app-header")?.getBoundingClientRect().height ?? 0;
    const bottomOffset = window.innerWidth <= 820 ? 72 : 16;
    if (rect.top >= headerHeight + 10 && rect.bottom <= window.innerHeight - bottomOffset) {
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    receipt.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });
  }, []);

  return (
    <section
      ref={receiptRef}
      className={cx("movement-receipt", `receipt-${tone}`)}
      role="status"
      aria-label={title}
    >
      <div className="receipt-head">
        <div className="receipt-title">
          <h3>{title}</h3>
          <p className="receipt-meta">
            <code>{reference}</code> · {timestamp} · {recorder}
          </p>
        </div>
        <span className="receipt-stamp" aria-hidden="true">
          <i className="fa-solid fa-check" />
          <span>บันทึกแล้ว</span>
        </span>
      </div>

      <div className="receipt-lines">
        {lines.map((line) => (
          <div className="receipt-line" key={`${line.code}-${line.direction}-${line.name}`}>
            <span className="receipt-line-main">
              <code>{line.code}</code>
              <span>{line.name}</span>
            </span>
            <span className={cx("receipt-delta", line.direction === "out" && "is-out")}>
              {line.direction === "in" ? "+" : "−"}
              {formatNumber(line.qty)} {line.unit}
            </span>
            <span className="receipt-flow">
              <span className="sr-only">คงเหลือจาก </span>
              <em>{formatNumber(line.before)}</em>
              <span className="sr-only"> เป็น </span>
              <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              <strong>{formatNumber(line.after)}</strong>
              <small>{line.unit}</small>
            </span>
          </div>
        ))}
      </div>

      {actions ? <div className="receipt-actions">{actions}</div> : null}
    </section>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("field", className)}>
      <div className="field-label">
        <label htmlFor={htmlFor}>
          {label}
          {required ? <span className="field-required" aria-hidden="true"> *</span> : null}
        </label>
        {hint ? <span className="field-hint">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export function QuantityStepper({
  id,
  value,
  onChange,
  unit,
  step = 1,
  min = 0,
  disabled = false,
  placeholder = "0",
  ariaLabel,
  inputRef,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string;
  step?: number;
  min?: number;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const numericValue = parseFloat(value || "0") || 0;
  const bump = (direction: 1 | -1) => {
    const next = Math.max(min, Number((numericValue + direction * step).toFixed(3)));
    onChange(String(next));
  };

  return (
    <div className={cx("number-stepper", disabled && "is-disabled")}>
      <button
        type="button"
        onClick={() => bump(-1)}
        disabled={disabled || numericValue <= min}
        aria-label={`ลด${ariaLabel}`}
      >
        <i className="fa-solid fa-minus" aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        id={id}
        type="number"
        inputMode="decimal"
        min={min}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
      />
      {unit ? <span className="number-unit">{unit}</span> : null}
      <button
        type="button"
        onClick={() => bump(1)}
        disabled={disabled}
        aria-label={`เพิ่ม${ariaLabel}`}
      >
        <i className="fa-solid fa-plus" aria-hidden="true" />
      </button>
    </div>
  );
}

export function PartPicker({
  label,
  items,
  value,
  onChange,
  filter,
  placeholder = "ค้นหารหัส หรือชื่ออะไหล่…",
  required = false,
  invalid = false,
  disabled = false,
  hint,
  hideLabel = false,
}: {
  label: string;
  items: InventoryItem[];
  value: string;
  onChange: (code: string) => void;
  filter?: (item: InventoryItem) => boolean;
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  hint?: string;
  hideLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-listbox`;
  const labelId = `${id}-label`;

  const selected = items.find((item) => item.code === value);
  const candidates = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (filter && !filter(item)) return false;
      if (!term) return true;
      return (
        item.code.toLowerCase().includes(term) ||
        item.short.toLowerCase().includes(term) ||
        item.pn.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term)
      );
    });
    return filtered.slice(0, 60);
  }, [items, query, filter]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const active = document.getElementById(`${listId}-option-${activeIndex}`);
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, listId, open]);

  const openPicker = () => {
    if (disabled) return;
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  };

  const choose = (item: InventoryItem) => {
    onChange(item.code);
    setOpen(false);
    setQuery("");
  };

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(candidates.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = candidates[activeIndex];
      if (item) choose(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className={cx("part-picker", open && "is-open")} ref={rootRef}>
      {hideLabel ? (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      ) : (
        <div className="field-label">
          <span id={labelId}>
            {label}
            {required ? <span className="field-required" aria-hidden="true"> *</span> : null}
          </span>
          {hint ? <span className="field-hint">{hint}</span> : null}
        </div>
      )}
      <button
        type="button"
        className={cx("picker-trigger", invalid && "is-invalid", selected && "has-value")}
        onClick={() => (open ? setOpen(false) : openPicker())}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={labelId}
        disabled={disabled}
      >
        {selected ? (
          <span className="picker-selected">
            <span className="code-chip">{selected.short}</span>
            <span className="picker-selected-name">{selected.name}</span>
            <span className="picker-selected-stock">
              {formatNumber(selected.balance)} {selected.unit}
            </span>
          </span>
        ) : (
          <span className="picker-placeholder">{placeholder}</span>
        )}
        <i className={cx("fa-solid", open ? "fa-chevron-up" : "fa-chevron-down")} aria-hidden="true" />
      </button>

      {open ? (
        <div className="picker-pop">
          <div className="picker-search">
            <i className="fa-solid fa-barcode" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleListKeyDown}
              placeholder="พิมพ์รหัส หรือยิงบาร์โค้ด…"
              aria-label={`ค้นหา${label}`}
              aria-controls={listId}
              aria-activedescendant={
                candidates[activeIndex] ? `${listId}-option-${activeIndex}` : undefined
              }
              autoComplete="off"
            />
            <kbd>ESC</kbd>
          </div>
          <ul id={listId} role="listbox" aria-labelledby={labelId} className="picker-list">
            {candidates.length === 0 ? (
              <li className="picker-empty">ไม่พบรายการที่ตรงกับ “{query}”</li>
            ) : (
              candidates.map((item, index) => (
                <li
                  key={item.code}
                  id={`${listId}-option-${index}`}
                  role="option"
                  aria-selected={item.code === value}
                  className={cx(
                    "picker-option",
                    index === activeIndex && "is-active",
                    item.code === value && "is-selected",
                  )}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(item)}
                >
                  <span className="picker-option-main">
                    <span className="picker-option-code">
                      <span className="code-chip">{item.short}</span>
                      <span className="picker-option-pn">{item.pn}</span>
                    </span>
                    <span className="picker-option-name">{item.name}</span>
                  </span>
                  <span className="picker-option-side">
                    <StatusBadge status={item.status} compact />
                    <span className="picker-option-stock">
                      {formatNumber(item.balance)} {item.unit}
                    </span>
                  </span>
                </li>
              ))
            )}
          </ul>
          <div className="picker-foot">
            <span>
              {candidates.length} รายการ · ใช้ ↑ ↓ เลือก · Enter ยืนยัน
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MiniBar({
  value,
  max,
  status,
}: {
  value: number;
  max: number;
  status: StockStatus;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div
      className={cx("mini-bar", `mini-bar-${status.toLowerCase()}`)}
      role="img"
      aria-label={`คงเหลือ ${formatNumber(value)} จาก MAX ${formatNumber(max)}`}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}
