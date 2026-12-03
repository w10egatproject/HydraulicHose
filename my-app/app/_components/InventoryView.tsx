"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { InventoryItem, StockStatus } from "../_lib/types";
import { cx, formatMoney, formatNumber, statusLabel } from "../_lib/format";
import {
  EmptyState,
  Field,
  MiniBar,
  PageHead,
  PanelHead,
  SearchField,
  StatusBadge,
  SystemTag,
} from "./ui";
import type { SharedViewProps } from "./view-types";

interface InventoryViewProps extends SharedViewProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onStartReceive: (item: InventoryItem) => void;
  onStartAssembly: (item: InventoryItem) => void;
}

type SortKey = "code" | "name" | "balance" | "value" | "status";

const SYSTEM_OPTIONS = [
  "Hose (สายไฮดรอลิก)",
  "Fitting JIC",
  "Fitting SAE Flange",
  "Fitting BSPP",
  "Fitting KOBELCO",
  "Fitting อื่น ๆ",
  "Sleeve (ปลอกย้ำ)",
];

const UNIT_OPTIONS = ["ชิ้น", "เมตร", "ชุด", "ม้วน"];

function statusRank(status: StockStatus): number {
  return status === "Out" ? 0 : status === "Low" ? 1 : 2;
}

export function InventoryView({
  data,
  submitMovement,
  searchInputRef,
  onStartReceive,
  onStartAssembly,
  onSelectItem,
  onToast,
  onNavigate,
}: InventoryViewProps) {
  const [search, setSearch] = useState("");
  const [system, setSystem] = useState("ALL");
  const [status, setStatus] = useState<StockStatus | null>(null);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [viewMode, setViewMode] = useState<"list" | "table">("list");
  const [addOpen, setAddOpen] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [newItem, setNewItem] = useState({
    code: "",
    short: "",
    pn: "",
    name: "",
    system: "Fitting JIC",
    unit: "ชิ้น",
    min: "",
    max: "",
    price: "",
    location: "",
  });
  const addFirstFieldRef = useRef<HTMLInputElement | null>(null);

  const inventory = data.inventory;
  const systems = useMemo(() => {
    const counts = new Map<string, number>();
    inventory.forEach((item) => counts.set(item.system, (counts.get(item.system) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [inventory]);

  const stats = useMemo(() => {
    const normal = inventory.filter((item) => item.status === "Normal").length;
    const low = inventory.filter((item) => item.status === "Low").length;
    const out = inventory.filter((item) => item.status === "Out").length;
    const value = inventory.reduce((sum, item) => sum + Math.max(0, item.value), 0);
    return { normal, low, out, value };
  }, [inventory]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = inventory.filter((item) => {
      const matchesTerm =
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.short.toLowerCase().includes(term) ||
        item.pn.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term);
      const matchesSystem = system === "ALL" || item.system === system;
      const matchesStatus = !status || item.status === status;
      return matchesTerm && matchesSystem && matchesStatus;
    });

    if (!sortKey) return rows;
    const direction = sortDirection === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      if (sortKey === "balance") return (a.balance - b.balance) * direction;
      if (sortKey === "value") return (a.value - b.value) * direction;
      if (sortKey === "status") return (statusRank(a.status) - statusRank(b.status)) * direction;
      const left = String(a[sortKey] ?? "").toLowerCase();
      const right = String(b[sortKey] ?? "").toLowerCase();
      return left.localeCompare(right, "th") * direction;
    });
  }, [inventory, search, system, status, sortKey, sortDirection]);

  const handleSort = (next: SortKey) => {
    if (sortKey === next) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(next);
      setSortDirection("asc");
    }
  };

  const resetFilters = () => {
    setSearch("");
    setSystem("ALL");
    setStatus(null);
    setSortKey(null);
  };

  const hasFilters = Boolean(search.trim()) || system !== "ALL" || status !== null;

  useEffect(() => {
    if (!addOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => addFirstFieldRef.current?.focus(), 80);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAddOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [addOpen]);

  const exportCsv = () => {
    const header = [
      "รหัส+Code",
      "รหัส",
      "รหัส/Code",
      "รายการ",
      "ระบบ",
      "คงเหลือ",
      "หน่วยนับ",
      "MIN",
      "MAX",
      "ราคาต่อหน่วย",
      "มูลค่ารวม",
      "สถานะ",
      "หมายเหตุ",
    ];
    const rows = filtered.map((item) => [
      item.code,
      item.short,
      item.pn,
      item.name,
      item.system,
      String(item.balance),
      item.unit,
      String(item.min),
      String(item.max),
      String(item.price),
      String(item.value),
      statusLabel(item.status),
      item.note,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `beml-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onToast(`ส่งออก ${filtered.length} รายการเป็น CSV แล้ว`, "info");
  };

  const submitNewItem = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAddError(null);
    if (!newItem.code.trim() || !newItem.name.trim()) {
      setAddError("กรุณากรอกรหัส+Code และรายการอะไหล่");
      return;
    }
    setAddSaving(true);
    try {
      const response = await submitMovement({
        type: "create-item",
        code: newItem.code.trim(),
        short: newItem.short.trim(),
        pn: newItem.pn.trim(),
        name: newItem.name.trim(),
        system: newItem.system,
        unit: newItem.unit,
        min: parseFloat(newItem.min || "0") || 0,
        max: parseFloat(newItem.max || "0") || 0,
        price: parseFloat(newItem.price || "0") || 0,
        location: newItem.location.trim(),
      });
      onToast(response.message || "เพิ่มรายการแล้ว");
      setAddOpen(false);
      const created = response.result?.item as InventoryItem | undefined;
      setNewItem({
        code: "",
        short: "",
        pn: "",
        name: "",
        system: "Fitting JIC",
        unit: "ชิ้น",
        min: "",
        max: "",
        price: "",
        location: "",
      });
      if (created) onStartReceive(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : "เพิ่มรายการไม่สำเร็จ";
      setAddError(message);
      onToast(message, "error");
    } finally {
      setAddSaving(false);
    }
  };

  return (
    <div className="view-stack">
      <PageHead
        title="คลังอะไหล่"
        description="รายการ Hose, Fitting, Sleeve พร้อมยอดคงเหลือและประวัติรายชิ้น"
        meta={
          <>
            <span className="head-fact">
              <i className="fa-solid fa-boxes-stacked" aria-hidden="true" />
              {formatNumber(inventory.length)} รายการในคลัง
            </span>
            <span className="head-fact">
              <i className="fa-solid fa-coins" aria-hidden="true" />
              มูลค่ารวม ฿{formatMoney(stats.value)}
            </span>
            <span className={cx("head-fact", stats.low + stats.out > 0 && "head-fact-warn")}>
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              {formatNumber(stats.low + stats.out)} รายการต้องจัดการ
            </span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>
              <i className="fa-solid fa-file-csv" aria-hidden="true" /> ส่งออก CSV
            </button>
            <button type="button" className="btn btn-secondary inventory-add-button" onClick={() => setAddOpen(true)}>
              <i className="fa-solid fa-plus" aria-hidden="true" /> เพิ่มรายการ
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate("printcheck")}>
              <i className="fa-solid fa-clipboard-check" aria-hidden="true" /> ไปนับสต็อก
            </button>
          </>
        }
      />

      <div className="inventory-summary">
        <button
          type="button"
          className={cx("summary-cell", status === null && "is-active")}
          onClick={() => setStatus(null)}
        >
          <span>ทั้งหมด</span>
          <strong>{formatNumber(inventory.length)}</strong>
        </button>
        <button
          type="button"
          className={cx("summary-cell summary-normal", status === "Normal" && "is-active")}
          onClick={() => setStatus(status === "Normal" ? null : "Normal")}
        >
          <span>ปกติ</span>
          <strong>{formatNumber(stats.normal)}</strong>
        </button>
        <button
          type="button"
          className={cx("summary-cell summary-low", status === "Low" && "is-active")}
          onClick={() => setStatus(status === "Low" ? null : "Low")}
        >
          <span>ใกล้หมด</span>
          <strong>{formatNumber(stats.low)}</strong>
        </button>
        <button
          type="button"
          className={cx("summary-cell summary-out", status === "Out" && "is-active")}
          onClick={() => setStatus(status === "Out" ? null : "Out")}
        >
          <span>หมด</span>
          <strong>{formatNumber(stats.out)}</strong>
        </button>
        <div className="summary-cell summary-value">
          <span>มูลค่าคงเหลือ</span>
          <strong>฿{formatMoney(stats.value)}</strong>
        </div>
      </div>

      <section className="surface inventory-panel">
        <PanelHead
          title="รายการอะไหล่ทั้งหมด"
          subtitle="คลิกแถวเพื่อเปิดรายละเอียด · ใช้ปุ่มดินสอเพื่อแก้ไขรายการ"
          actions={
            <div className="inventory-panel-tools">
              <span className="panel-count">
                {formatNumber(filtered.length)} / {formatNumber(inventory.length)}
              </span>
              <div className="inventory-view-switch" role="group" aria-label="รูปแบบการแสดงผล">
                <button
                  type="button"
                  className={cx(viewMode === "list" && "is-active")}
                  aria-pressed={viewMode === "list"}
                  onClick={() => setViewMode("list")}
                >
                  <i className="fa-solid fa-list" aria-hidden="true" /> รายการ
                </button>
                <button
                  type="button"
                  className={cx(viewMode === "table" && "is-active")}
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                >
                  <i className="fa-solid fa-table-cells-large" aria-hidden="true" /> ตาราง
                </button>
              </div>
            </div>
          }
        />
        <div className="inventory-toolbar">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="ค้นหารหัส+Code, P/N หรือชื่ออะไหล่…"
            label="ค้นหาอะไหล่"
            shortcutHint
            inputRef={searchInputRef}
            className="inventory-search"
          />
          <label className="select-wrap">
            <span className="sr-only">หมวดอะไหล่</span>
            <select className="select" value={system} onChange={(event) => setSystem(event.target.value)}>
              <option value="ALL">ทุกหมวด</option>
              {systems.map(([value, count]) => (
                <option key={value} value={value}>
                  {value} ({count})
                </option>
              ))}
            </select>
            <i className="fa-solid fa-chevron-down" aria-hidden="true" />
          </label>
          <label className="select-wrap">
            <span className="sr-only">สถานะ</span>
            <select
              className="select"
              value={status ?? "ALL"}
              onChange={(event) =>
                setStatus(event.target.value === "ALL" ? null : (event.target.value as StockStatus))
              }
            >
              <option value="ALL">ทุกสถานะ</option>
              <option value="Normal">ปกติ</option>
              <option value="Low">ใกล้หมด</option>
              <option value="Out">หมด</option>
            </select>
            <i className="fa-solid fa-chevron-down" aria-hidden="true" />
          </label>
          <label className="select-wrap">
            <span className="sr-only">เรียงตาม</span>
            <select
              className="select"
              value={sortKey ?? ""}
              onChange={(event) => {
                const value = event.target.value as SortKey | "";
                setSortKey(value || null);
                setSortDirection("asc");
              }}
            >
              <option value="">เรียงตามชีต</option>
              <option value="code">รหัส</option>
              <option value="name">ชื่อรายการ</option>
              <option value="balance">คงเหลือ</option>
              <option value="value">มูลค่า</option>
              <option value="status">สถานะ</option>
            </select>
            <i className="fa-solid fa-chevron-down" aria-hidden="true" />
          </label>
          {hasFilters ? (
            <button type="button" className="text-button toolbar-reset" onClick={resetFilters}>
              <i className="fa-solid fa-filter-circle-xmark" aria-hidden="true" /> ล้างตัวกรอง
            </button>
          ) : null}
        </div>

        {viewMode === "list" ? (
          <div className="inventory-ledger">
            {filtered.map((item) => (
              <div
                key={item.code}
                className={cx(
                  "ledger-row",
                  item.status === "Low" && "is-low",
                  item.status === "Out" && "is-out",
                )}
              >
                <button
                  type="button"
                  className="ledger-open"
                  onClick={() => onSelectItem(item)}
                  title={`${item.name} — ${formatNumber(item.balance)} ${item.unit}`}
                >
                  <ItemThumb item={item} />
                  <span className="ledger-main">
                    <span className="ledger-name">{item.name}</span>
                    <span className="ledger-meta">
                      {item.code} · {item.system}
                    </span>
                  </span>
                </button>
                <span className="ledger-qty">
                  <strong>{formatNumber(item.balance)}</strong>
                  <small>{item.unit}</small>
                  {item.status !== "Normal" ? <em>{statusLabel(item.status)}</em> : null}
                </span>
                <span className="ledger-state">
                  <StatusBadge status={item.status} compact />
                </span>
                <button
                  type="button"
                  className="ledger-edit"
                  onClick={() => onSelectItem(item)}
                  aria-label={`เปิดรายละเอียดและแก้ไข ${item.name}`}
                  title="รายละเอียด / แก้ไข"
                >
                  <i className="fa-solid fa-pencil" aria-hidden="true" />
                </button>
              </div>
            ))}
            {filtered.length === 0 ? (
              <EmptyState
                icon="fa-magnifying-glass"
                title="ไม่พบรายการอะไหล่"
                description="ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง"
                action={
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                    ล้างตัวกรอง
                  </button>
                }
              />
            ) : null}
          </div>
        ) : null}

        {viewMode === "table" ? (
          <>
        <div className="table-scroll inventory-table-wrap">
          <table className="data-table inventory-table">
            <thead>
              <tr>
                <th>
                  <button type="button" className="sort-button" onClick={() => handleSort("code")}>
                    รหัส / Code
                    <SortMark active={sortKey === "code"} direction={sortDirection} />
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-button" onClick={() => handleSort("name")}>
                    รายการอะไหล่
                    <SortMark active={sortKey === "name"} direction={sortDirection} />
                  </button>
                </th>
                <th>หมวด</th>
                <th className="num">
                  <button type="button" className="sort-button" onClick={() => handleSort("balance")}>
                    คงเหลือ
                    <SortMark active={sortKey === "balance"} direction={sortDirection} />
                  </button>
                </th>
                <th className="num">MIN / MAX</th>
                <th className="num">ราคา/หน่วย</th>
                <th className="num">
                  <button type="button" className="sort-button" onClick={() => handleSort("value")}>
                    มูลค่า
                    <SortMark active={sortKey === "value"} direction={sortDirection} />
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-button" onClick={() => handleSort("status")}>
                    สถานะ
                    <SortMark active={sortKey === "status"} direction={sortDirection} />
                  </button>
                </th>
                <th className="num">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item.code}
                  className={cx(
                    "inventory-row",
                    item.status === "Low" && "is-low",
                    item.status === "Out" && "is-out",
                  )}
                  onClick={() => onSelectItem(item)}
                >
                  <td>
                    <span className="code-cell">
                      <span className="code-chip">{item.short}</span>
                      <span>
                        <code>{item.code}</code>
                        <small>{item.pn}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="name-cell">{item.name}</span>
                    {item.note ? <span className="row-note">{item.note}</span> : null}
                  </td>
                  <td>
                    <SystemTag system={item.system} />
                  </td>
                  <td className="num">
                    <strong className={cx("balance-number", item.status === "Out" && "text-red", item.status === "Low" && "text-amber")}>
                      {formatNumber(item.balance)}
                    </strong>
                    <span className="unit-text">{item.unit}</span>
                    <MiniBar value={item.balance} max={item.max} status={item.status} />
                  </td>
                  <td className="num muted">
                    {formatNumber(item.min)} / {formatNumber(item.max)}
                  </td>
                  <td className="num muted">฿{formatMoney(item.price)}</td>
                  <td className="num">฿{formatMoney(item.value)}</td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="num">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="icon-button"
                        title={`เปิดรายละเอียด ${item.code}`}
                        aria-label={`เปิดรายละเอียด ${item.code}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectItem(item);
                        }}
                      >
                        <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        title={`รับเข้า ${item.code}`}
                        aria-label={`รับเข้า ${item.code}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onStartReceive(item);
                        }}
                      >
                        <i className="fa-solid fa-arrow-down" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        title={`เปิดงานประกอบ ${item.code}`}
                        aria-label={`เปิดงานประกอบ ${item.code}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onStartAssembly(item);
                        }}
                      >
                        <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <EmptyState
              icon="fa-magnifying-glass"
              title="ไม่พบรายการอะไหล่"
              description="ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง"
              action={
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  ล้างตัวกรอง
                </button>
              }
            />
          ) : null}
        </div>

        <div className="inventory-cards">
          {filtered.map((item) => (
            <div
              key={item.code}
              className={cx(
                "inventory-card",
                item.status === "Low" && "is-low",
                item.status === "Out" && "is-out",
              )}
              onClick={() => onSelectItem(item)}
            >
              <span className="inventory-card-head">
                <span className="code-chip">{item.short}</span>
                <StatusBadge status={item.status} compact />
              </span>
              <span className="inventory-card-name">{item.name}</span>
              <span className="inventory-card-meta">
                {item.code} · {item.unit}
              </span>
              <span className="inventory-card-foot">
                <span>
                  <small>คงเหลือ</small>
                  <strong>
                    {formatNumber(item.balance)} <em>/ MIN {formatNumber(item.min)}</em>
                  </strong>
                </span>
                <span className="inventory-card-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`เปิดรายละเอียด ${item.code}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectItem(item);
                    }}
                  >
                    <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`รับเข้า ${item.code}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onStartReceive(item);
                    }}
                  >
                    <i className="fa-solid fa-arrow-down" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`เปิดงานประกอบ ${item.code}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onStartAssembly(item);
                    }}
                  >
                    <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" />
                  </button>
                </span>
              </span>
            </div>
          ))}
          {filtered.length === 0 ? (
            <EmptyState
              compact
              icon="fa-magnifying-glass"
              title="ไม่พบรายการอะไหล่"
              description="ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง"
            />
          ) : null}
        </div>
          </>
        ) : null}
      </section>

      <button
        type="button"
        className="inventory-fab"
        onClick={() => setAddOpen(true)}
        aria-label="เพิ่มรายการอะไหล่"
        title="เพิ่มรายการอะไหล่"
      >
        <i className="fa-solid fa-plus" aria-hidden="true" />
      </button>

      {addOpen ? (
        <div className="drawer-backdrop" onClick={() => setAddOpen(false)}>
          <aside
            className="drawer add-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-item-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="drawer-head">
              <div>
                <h2 id="add-item-title">เพิ่มรายการอะไหล่</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setAddOpen(false)} aria-label="ปิด">
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>
            <form className="drawer-body add-form" onSubmit={submitNewItem}>
              <p className="drawer-desc">
                เพิ่มรายการใหม่เข้าคลังด้วยยอดเริ่มต้น 0 — จากนั้นบันทึกรับเข้าเพื่อขึ้นยอดจริง
              </p>
              {addError ? (
                <div className="inline-error" role="alert">
                  <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {addError}
                </div>
              ) : null}
              <div className="form-grid">
                <Field label="รหัส+Code" htmlFor="new-code" required hint="เช่น A8/GJS80">
                  <input
                    ref={addFirstFieldRef}
                    id="new-code"
                    className="input"
                    value={newItem.code}
                    onChange={(event) => setNewItem((current) => ({ ...current, code: event.target.value }))}
                    placeholder="A8/GJS80"
                  />
                </Field>
                <Field label="รหัสย่อ" htmlFor="new-short" hint="ใช้บน Bin Map">
                  <input
                    id="new-short"
                    className="input"
                    value={newItem.short}
                    onChange={(event) => setNewItem((current) => ({ ...current, short: event.target.value }))}
                    placeholder="A8"
                  />
                </Field>
                <Field label="รหัส/Code (P/N)" htmlFor="new-pn">
                  <input
                    id="new-pn"
                    className="input"
                    value={newItem.pn}
                    onChange={(event) => setNewItem((current) => ({ ...current, pn: event.target.value }))}
                    placeholder="GJS80"
                  />
                </Field>
                <Field label="รายการอะไหล่" htmlFor="new-name" required className="field-span-2">
                  <input
                    id="new-name"
                    className="input"
                    value={newItem.name}
                    onChange={(event) => setNewItem((current) => ({ ...current, name: event.target.value }))}
                    placeholder="SIZE No.8 FITTING FEMALE JIC"
                  />
                </Field>
                <Field label="หมวด" htmlFor="new-system">
                  <select
                    id="new-system"
                    className="select"
                    value={newItem.system}
                    onChange={(event) => setNewItem((current) => ({ ...current, system: event.target.value }))}
                  >
                    {SYSTEM_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="หน่วยนับ" htmlFor="new-unit">
                  <select
                    id="new-unit"
                    className="select"
                    value={newItem.unit}
                    onChange={(event) => setNewItem((current) => ({ ...current, unit: event.target.value }))}
                  >
                    {UNIT_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="MIN" htmlFor="new-min">
                  <input
                    id="new-min"
                    className="input"
                    type="number"
                    min="0"
                    value={newItem.min}
                    onChange={(event) => setNewItem((current) => ({ ...current, min: event.target.value }))}
                    placeholder="5"
                  />
                </Field>
                <Field label="MAX" htmlFor="new-max">
                  <input
                    id="new-max"
                    className="input"
                    type="number"
                    min="0"
                    value={newItem.max}
                    onChange={(event) => setNewItem((current) => ({ ...current, max: event.target.value }))}
                    placeholder="20"
                  />
                </Field>
                <Field label="ราคาต่อหน่วย (บาท)" htmlFor="new-price">
                  <input
                    id="new-price"
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={newItem.price}
                    onChange={(event) => setNewItem((current) => ({ ...current, price: event.target.value }))}
                    placeholder="0.00"
                  />
                </Field>
                <Field label="ที่ตั้ง / ชั้นวาง" htmlFor="new-location">
                  <input
                    id="new-location"
                    className="input"
                    value={newItem.location}
                    onChange={(event) => setNewItem((current) => ({ ...current, location: event.target.value }))}
                    placeholder="เช่น C4"
                  />
                </Field>
              </div>
              <div className="drawer-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setAddOpen(false)}>
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn-primary" disabled={addSaving}>
                  {addSaving ? (
                    <>
                      <i className="fa-solid fa-circle-notch is-spinning" aria-hidden="true" /> กำลังบันทึก…
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-plus" aria-hidden="true" /> เพิ่มรายการ
                    </>
                  )}
                </button>
              </div>
            </form>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function SortMark({
  active,
  direction,
}: {
  active: boolean;
  direction: "asc" | "desc";
}) {
  if (!active) return <i className="fa-solid fa-sort sort-mark" aria-hidden="true" />;
  return (
    <i
      className={cx("fa-solid", direction === "asc" ? "fa-sort-up" : "fa-sort-down", "sort-mark is-active")}
      aria-hidden="true"
    />
  );
}

function ItemThumb({ item }: { item: InventoryItem }) {
  const [failed, setFailed] = useState(false);
  const icon = item.system.includes("Hose")
    ? "fa-route"
    : item.system.includes("Sleeve")
      ? "fa-ring"
      : "fa-link";

  if (item.image && !failed) {
    return (
      <span className="ledger-thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.image} alt="" loading="lazy" onError={() => setFailed(true)} />
      </span>
    );
  }

  return (
    <span className="ledger-thumb ledger-thumb-fallback" aria-hidden="true">
      <i className={`fa-solid ${icon}`} />
    </span>
  );
}
