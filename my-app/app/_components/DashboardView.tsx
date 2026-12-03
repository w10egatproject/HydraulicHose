"use client";

import { useMemo, useRef, useState } from "react";
import type { InventoryItem, OutputRecord, StockStatus } from "../_lib/types";
import {
  cx,
  formatMoney,
  formatNumber,
  statusLabel,
  thaiDate,
  timeAgo,
} from "../_lib/format";
import { EmptyState, PageHead, PanelHead, SearchField, StatusBadge } from "./ui";
import type { SharedViewProps } from "./view-types";

interface DashboardViewProps extends SharedViewProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onStartReceive: () => void;
  onStartAssembly: () => void;
  attentionCount: number;
}

function bangkokDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function weekdayLabel(): string {
  return new Intl.DateTimeFormat("th-TH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date());
}

function StatusMark({ status }: { status: "Low" | "Out" }) {
  return (
    <span
      className={cx("status-mark", status === "Low" ? "status-mark-low" : "status-mark-out")}
      aria-hidden="true"
    >
      {status === "Low" ? (
        <svg viewBox="0 0 10 10">
          <rect x="4.2" y="1.4" width="1.6" height="4.6" rx="0.8" fill="currentColor" />
          <circle cx="5" cy="8" r="1" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 10 10">
          <path
            d="M2.2 2.2l5.6 5.6M7.8 2.2l-5.6 5.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
}

function outputStockAfter(output: OutputRecord, inventory: InventoryItem[]) {
  const requested = [
    { code: output.hoseCode, qty: output.hoseQty },
    { code: output.fitting1Code, qty: output.fitting1Qty },
    { code: output.fitting2Code, qty: output.fitting2Qty },
    { code: output.sleeveCode, qty: output.sleeveQty },
  ].filter((part) => part.code && part.qty > 0);

  const grouped = new Map<string, { short: string; qty: number; unit: string; balance: number }>();
  requested.forEach((part) => {
    const item = inventory.find((candidate) => candidate.code === part.code);
    if (!item) return;
    const previous = grouped.get(item.code);
    if (previous) {
      previous.qty += part.qty;
    } else {
      grouped.set(item.code, {
        short: item.short,
        qty: part.qty,
        unit: item.unit,
        balance: item.balance,
      });
    }
  });
  return [...grouped.values()];
}

export function DashboardView({
  data,
  recorder,
  searchInputRef,
  onStartReceive,
  onStartAssembly,
  onSelectItem,
  onNavigate,
  attentionCount,
}: DashboardViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSystem, setSelectedSystem] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<StockStatus | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);

  const inventory = data.inventory;
  const todayKey = bangkokDateKey(new Date());
  const todayInputs = data.inputs.filter((record) => bangkokDateKey(record.date) === todayKey);
  const todayOutputs = data.outputs.filter((record) => bangkokDateKey(record.date) === todayKey);
  const lastInput = data.inputs[0];
  const lastOutput = data.outputs[0];

  const stats = useMemo(() => {
    const total = inventory.length;
    const normal = inventory.filter((item) => item.status === "Normal").length;
    const low = inventory.filter((item) => item.status === "Low").length;
    const out = inventory.filter((item) => item.status === "Out").length;
    const stockValue = inventory.reduce((sum, item) => sum + Math.max(0, item.value), 0);
    const hoseMetres = todayOutputs.reduce((sum, record) => sum + record.hoseQty, 0);
    const todayPieces = todayOutputs.reduce(
      (sum, record) => sum + record.fitting1Qty + record.fitting2Qty + record.sleeveQty,
      0,
    );
    return {
      total,
      normal,
      low,
      out,
      stockValue,
      hoseMetres,
      todayPieces,
      normalPct: total ? Math.round((normal / total) * 100) : 0,
      lowPct: total ? Math.round((low / total) * 100) : 0,
      outPct: total ? Math.round((out / total) * 100) : 0,
    };
  }, [inventory, todayOutputs]);

  const systems = useMemo(() => {
    const counts = new Map<string, number>();
    inventory.forEach((item) => counts.set(item.system, (counts.get(item.system) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [inventory]);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return inventory.filter((item) => {
      const matchTerm =
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.short.toLowerCase().includes(term) ||
        item.pn.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term);
      const matchSystem = selectedSystem === "ALL" || item.system === selectedSystem;
      const matchStatus = !statusFilter || item.status === statusFilter;
      return matchTerm && matchSystem && matchStatus;
    });
  }, [inventory, searchTerm, selectedSystem, statusFilter]);

  const attention = useMemo(() => {
    const urgent = inventory
      .filter((item) => item.status === "Out")
      .sort((a, b) => a.balance - b.balance)
      .slice(0, 3);
    const near = inventory
      .filter((item) => item.status === "Low")
      .sort((a, b) => a.balance - b.balance)
      .slice(0, 4);
    return [...urgent, ...near];
  }, [inventory]);

  const lastOutputStock = useMemo(
    () => (lastOutput ? outputStockAfter(lastOutput, inventory) : []),
    [lastOutput, inventory],
  );

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedSystem("ALL");
    setStatusFilter(null);
  };

  const hasFilters = Boolean(searchTerm.trim()) || selectedSystem !== "ALL" || statusFilter !== null;
  const circumference = 2 * Math.PI * 52;
  const normalLength = (stats.normalPct / 100) * circumference;
  const lowLength = (stats.lowPct / 100) * circumference;
  const outLength = (stats.outPct / 100) * circumference;

  return (
    <div className="view-stack">
      <PageHead
        title="ภาพรวมหน้างาน"
        description={`${weekdayLabel()} · คลัง Hose / Fitting / Sleeve พร้อมใช้งาน ${formatNumber(stats.total)} รายการ`}
        meta={
          <>
            <span className="head-fact">
              <i className="fa-solid fa-user-pen" aria-hidden="true" />
              {recorder || "ยังไม่ได้ระบุชื่อผู้บันทึก"}
            </span>
            <span className="head-fact">
              <i className="fa-solid fa-clock-rotate-left" aria-hidden="true" />
              อัปเดต {data.meta.lastUpdated ? timeAgo(data.meta.lastUpdated) : "—"}
            </span>
            <span className={cx("head-fact", stats.out > 0 && "head-fact-warn")}>
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              ต้องจัดการ {formatNumber(attentionCount)} รายการ
            </span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={onStartReceive}>
              <i className="fa-solid fa-arrow-down" aria-hidden="true" /> บันทึกรับเข้า
            </button>
            <button type="button" className="btn btn-primary" onClick={onStartAssembly}>
              <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" /> เปิดงานประกอบ
            </button>
          </>
        }
      />

      <section className="dispatch-board" aria-labelledby="dispatch-title">
        <div className="dispatch-head">
          <div>
            <h2 id="dispatch-title">กะวันนี้</h2>
          </div>
          <div className="dispatch-roll">
            <span>
              <strong>{formatNumber(todayInputs.length + todayOutputs.length)}</strong> ความเคลื่อนไหว
            </span>
            <span className="dispatch-divider" aria-hidden="true" />
            <span>
              <strong>{formatNumber(stats.hoseMetres)}</strong> เมตรที่ประกอบ
            </span>
          </div>
        </div>

        <div className="dispatch-lanes">
          <div className="dispatch-lane">
            <div className="lane-head">
              <span className="lane-icon lane-icon-in">
                <i className="fa-solid fa-arrow-down" aria-hidden="true" />
              </span>
              <div>
                <h3>ของเข้าคลัง</h3>
                <p>รับ Hose, Fitting หรือ Sleeve เข้าชั้นวาง</p>
              </div>
            </div>

            <div className="lane-metrics">
              <span>
                <strong>{formatNumber(todayInputs.length)}</strong>
                <small>ใบรับวันนี้</small>
              </span>
              <span>
                <strong>{formatNumber(todayInputs.reduce((sum, record) => sum + record.qty, 0))}</strong>
                <small>หน่วยที่รับเข้า</small>
              </span>
            </div>

            <div className="lane-last">
              {lastInput ? (
                <>
                  <span className="lane-last-label">ล่าสุด</span>
                  <div className="lane-last-line">
                    <code>{lastInput.itemShort}</code>
                    <span>{lastInput.itemName}</span>
                    <strong>
                      +{formatNumber(lastInput.qty)} {lastInput.unit}
                    </strong>
                  </div>
                  <span className="lane-last-meta">
                    {thaiDate(lastInput.date)} · {lastInput.recorder}
                  </span>
                </>
              ) : (
                <span className="lane-empty">ยังไม่มีประวัติรับเข้าในระบบ</span>
              )}
            </div>

            <button type="button" className="btn btn-secondary lane-action" onClick={onStartReceive}>
              บันทึกรับเข้า <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </button>
          </div>

          <div className="dispatch-lane dispatch-lane-primary">
            <div className="lane-head">
              <span className="lane-icon lane-icon-out">
                <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" />
              </span>
              <div>
                <h3>ประกอบและเบิกสาย</h3>
                <p>Hose + Fitting + Sleeve — ตัดสต็อกทั้งใบงาน</p>
              </div>
              <span className="stamp">ตัดสต็อกอัตโนมัติ</span>
            </div>

            <div className="lane-metrics lane-metrics-dark">
              <span>
                <strong>{formatNumber(todayOutputs.length)}</strong>
                <small>งานวันนี้</small>
              </span>
              <span>
                <strong>{formatNumber(stats.todayPieces)}</strong>
                <small>Fitting + Sleeve</small>
              </span>
              <span>
                <strong>{formatNumber(stats.hoseMetres)}</strong>
                <small>เมตร Hose</small>
              </span>
            </div>

            <div className="lane-last lane-last-ticket">
              {lastOutput ? (
                <>
                  <div className="mini-ticket-head">
                    <span>งานล่าสุด</span>
                    <code>{lastOutput.code}</code>
                  </div>
                  <div className="mini-ticket-row">
                    <span>
                      <i className="fa-solid fa-route" aria-hidden="true" /> {lastOutput.hoseCode}
                      <em>{formatNumber(lastOutput.hoseQty)} {lastOutput.hoseUnit}</em>
                    </span>
                    {lastOutput.fitting1Code ? (
                      <span>
                        <i className="fa-solid fa-link" aria-hidden="true" /> {lastOutput.fitting1Code}
                      </span>
                    ) : null}
                    {lastOutput.fitting2Code ? <span>{lastOutput.fitting2Code}</span> : null}
                    {lastOutput.sleeveCode ? <span>{lastOutput.sleeveCode}</span> : null}
                    <span className="mini-ticket-angle">{lastOutput.angle}°</span>
                  </div>
                  <span className="lane-last-meta">
                    {lastOutput.department || "ไม่ระบุแผนก"} · {lastOutput.workOrder || "ไม่ระบุ W/O"} ·{" "}
                    {lastOutput.recorder}
                  </span>
                  {lastOutputStock.length > 0 ? (
                    <div className="mini-impact" aria-label="สต็อกคงเหลือหลังตัดงานล่าสุด">
                      <span className="mini-impact-label">คงเหลือหลังตัด</span>
                      {lastOutputStock.map((part) => (
                        <span key={part.short} className="mini-impact-item">
                          <code>{part.short}</code>
                          <em>−{formatNumber(part.qty)}</em>
                          <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                          <strong>{formatNumber(part.balance)}</strong>
                          <small>{part.unit}</small>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : (
                <span className="lane-empty">ยังไม่มีงานประกอบวันนี้ — เปิดงานแรกได้เลย</span>
              )}
            </div>

            <button type="button" className="btn btn-amber lane-action" onClick={onStartAssembly}>
              เปิดงานประกอบ <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <div className="dashboard-middle">
        <div className="dashboard-left">
        <div className="metric-strip" role="group" aria-label="สรุปคลัง">
          <div className="metric">
            <span className="metric-label">รายการทั้งหมด</span>
            <strong>{formatNumber(stats.total)}</strong>
            <span className="metric-foot">ในคลัง Hose / Fitting / Sleeve</span>
          </div>
          <div className="metric metric-low">
            <span className="metric-label">ต่ำกว่า MIN</span>
            <strong>{formatNumber(stats.low)}</strong>
            <span className="metric-foot">{stats.lowPct}% ของทั้งหมด</span>
          </div>
          <div className="metric metric-out">
            <span className="metric-label">หมดคลัง</span>
            <strong>{formatNumber(stats.out)}</strong>
            <span className="metric-foot">ต้องสั่งหรือนับซ้ำ</span>
          </div>
          <div className="metric metric-value">
            <span className="metric-label">มูลค่าคงเหลือ</span>
            <strong className="metric-money">฿{formatMoney(stats.stockValue)}</strong>
            <span className="metric-foot">ตามราคาต่อหน่วยในชีต</span>
          </div>
        </div>

        <section className="surface activity-panel activity-panel-compact">
          <PanelHead
            title="ความเคลื่อนไหวล่าสุด"
            subtitle="รับเข้าและประกอบสายที่เพิ่งบันทึก"
            actions={
              <button type="button" className="text-button" onClick={() => onNavigate("inventory")}>
                ดูคลัง <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              </button>
            }
          />
          <div className="activity-list">
            {[...data.inputs.slice(0, 2).map((record) => ({ kind: "input" as const, record })), ...data.outputs.slice(0, 2).map((record) => ({ kind: "output" as const, record }))]
              .sort((a, b) => new Date(b.record.date).getTime() - new Date(a.record.date).getTime())
              .slice(0, 4)
              .map((entry) =>
                entry.kind === "input" ? (
                  <button
                    key={`in-${entry.record.id}`}
                    type="button"
                    className="activity-row"
                    onClick={() => {
                      const item = inventory.find((candidate) => candidate.code === entry.record.itemCode);
                      if (item) onSelectItem(item);
                    }}
                  >
                    <span className="activity-icon activity-in">
                      <i className="fa-solid fa-arrow-down" aria-hidden="true" />
                    </span>
                    <span className="activity-main">
                      <strong>รับเข้า {entry.record.itemShort}</strong>
                      <small>{entry.record.itemName}</small>
                    </span>
                    <span className="activity-qty">
                      +{formatNumber(entry.record.qty)} {entry.record.unit}
                    </span>
                    <span className="activity-meta">
                      {entry.record.recorder} · {timeAgo(entry.record.date)}
                    </span>
                  </button>
                ) : (
                  <button
                    key={`out-${entry.record.id}`}
                    type="button"
                    className="activity-row"
                    onClick={() => {
                      const item = inventory.find((candidate) => candidate.code === entry.record.hoseCode);
                      if (item) onSelectItem(item);
                    }}
                  >
                    <span className="activity-icon activity-out">
                      <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" />
                    </span>
                    <span className="activity-main">
                      <strong>ประกอบ {entry.record.code}</strong>
                      <small>
                        {entry.record.hoseCode} · {entry.record.department || "ไม่ระบุแผนก"}
                      </small>
                    </span>
                    <span className="activity-qty">{formatNumber(entry.record.hoseQty)} {entry.record.hoseUnit}</span>
                    <span className="activity-meta">
                      {entry.record.recorder} · {timeAgo(entry.record.date)}
                    </span>
                  </button>
                ),
              )}
            {data.inputs.length === 0 && data.outputs.length === 0 ? (
              <EmptyState
                compact
                icon="fa-clock-rotate-left"
                title="ยังไม่มีความเคลื่อนไหว"
                description="เมื่อมีการรับเข้าหรือประกอบสาย รายการจะแสดงที่นี่"
              />
            ) : null}
          </div>
        </section>
        </div>

        <aside className="attention-panel" aria-labelledby="attention-title">
          <div className="attention-head">
            <div>
              <h2 id="attention-title">ต้องจัดการ</h2>
            </div>
            <div className="attention-head-side">
              <button type="button" className="attention-open" onClick={() => onNavigate("inventory")}>
                ดูทั้งหมด <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              </button>
              <span className="attention-count">{formatNumber(attentionCount)}</span>
            </div>
          </div>
          <p className="attention-desc">
            แสดง {formatNumber(attention.length)} จาก {formatNumber(attentionCount)} รายการ — แตะเพื่อจัดการ
          </p>
          <ul className="attention-list">
            {attention.length > 0 ? (
              attention.map((item) => (
                <li key={item.code}>
                  <button type="button" onClick={() => onSelectItem(item)}>
                    <span className="attention-code">{item.short}</span>
                    <span className="attention-name">
                      {item.name}
                      <small>
                        คงเหลือ {formatNumber(item.balance)} / MIN {formatNumber(item.min)} {item.unit}
                      </small>
                    </span>
                    <StatusBadge status={item.status} compact />
                  </button>
                </li>
              ))
            ) : (
              <li className="attention-empty">ทุกรายการอยู่ในเกณฑ์ปกติ</li>
            )}
          </ul>
        </aside>
      </div>

      <section className="map-layout">
        <div className="surface map-panel" ref={mapRef}>
          <PanelHead
            title="แผนผังคลัง (Bin Map)"
            subtitle="แต่ละวง = 1 รายการ · คลิกเพื่อดูรายละเอียดและเปิดงาน"
            actions={
              <SearchField
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="ค้นหารหัส / ชื่ออะไหล่…"
                label="ค้นหาในแผนผังคลัง"
                shortcutHint
                inputRef={searchInputRef}
                className="map-search"
              />
            }
          />
          <div className="map-toolbar">
            <div className="map-filters">
              <div className="chip-row" role="group" aria-label="กรองหมวด">
                <button
                  type="button"
                  className={cx("beml-chip", selectedSystem === "ALL" && "is-active")}
                  onClick={() => setSelectedSystem("ALL")}
                >
                  ทั้งหมด <em>{inventory.length}</em>
                </button>
                {systems.map(([system, count]) => (
                  <button
                    type="button"
                    key={system}
                    className={cx("beml-chip", selectedSystem === system && "is-active")}
                    onClick={() => setSelectedSystem(selectedSystem === system ? "ALL" : system)}
                  >
                    {system.replace(" (สายไฮดรอลิก)", "").replace(" (ปลอกย้ำ)", "")} <em>{count}</em>
                  </button>
                ))}
              </div>
              <div className="chip-row chip-row-status" role="group" aria-label="กรองสถานะ">
                <button
                  type="button"
                  className={cx("beml-chip beml-chip-status", statusFilter === null && "is-active")}
                  onClick={() => setStatusFilter(null)}
                >
                  ทุกสถานะ
                </button>
                <button
                  type="button"
                  className={cx("beml-chip beml-chip-status", statusFilter === "Low" && "is-active")}
                  onClick={() => setStatusFilter(statusFilter === "Low" ? null : "Low")}
                >
                  ใกล้หมด <em>{stats.low}</em>
                </button>
                <button
                  type="button"
                  className={cx("beml-chip beml-chip-status", statusFilter === "Out" && "is-active")}
                  onClick={() => setStatusFilter(statusFilter === "Out" ? null : "Out")}
                >
                  หมด <em>{stats.out}</em>
                </button>
              </div>
            </div>
            <div className="map-legend" aria-label="คำอธิบายสีและสัญลักษณ์">
              <span>
                <i className="dot dot-normal" aria-hidden="true" /> ปกติ
              </span>
              <span>
                <StatusMark status="Low" /> ใกล้หมด
              </span>
              <span>
                <StatusMark status="Out" /> หมด
              </span>
              <span>
                <i className="dot dot-incoming" aria-hidden="true" /> รอรับของ
              </span>
            </div>
          </div>

          <div className="map-result-line">
            <span>
              แสดง <strong>{formatNumber(filtered.length)}</strong> จาก {formatNumber(inventory.length)} รายการ
              {selectedSystem !== "ALL" ? ` · ${selectedSystem}` : ""}
              {statusFilter ? ` · ${statusLabel(statusFilter)}` : ""}
              {searchTerm.trim() ? ` · “${searchTerm.trim()}”` : ""}
            </span>
            {hasFilters ? (
              <button type="button" className="text-button" onClick={resetFilters}>
                <i className="fa-solid fa-filter-circle-xmark" aria-hidden="true" /> ล้างตัวกรอง
              </button>
            ) : null}
          </div>

          <div className="bin-grid">
            {filtered.map((item) => {
              const isOut = item.status === "Out";
              const isLow = item.status === "Low";
              const pct = isOut
                ? 100
                : Math.min(100, Math.max(4, Math.round((item.balance / Math.max(item.max, 1)) * 100)));
              const ringColor = isOut ? "#c44550" : isLow ? "#e6a41b" : "#0e8b7c";
              return (
                <button
                  type="button"
                  key={item.code}
                  onClick={() => onSelectItem(item)}
                  title={`${item.name} — คงเหลือ ${formatNumber(item.balance)} / MIN ${formatNumber(item.min)} ${item.unit}`}
                  className="bin-ring"
                >
                  <svg viewBox="0 0 36 36" aria-hidden="true">
                    <circle className="bin-track" cx="18" cy="18" r="16" />
                    <circle
                      className="bin-arc"
                      cx="18"
                      cy="18"
                      r="16"
                      pathLength={100}
                      stroke={ringColor}
                      strokeDasharray={`${pct} 100`}
                    />
                  </svg>
                  <span className={cx("bin-fill", isOut && "out", isLow && "low")}>
                    <span className="bin-label">{item.short}</span>
                  </span>
                  {isLow ? <StatusMark status="Low" /> : isOut ? <StatusMark status="Out" /> : null}
                  {item.incoming > 0 ? <span className="bin-dot" aria-hidden="true" /> : null}
                  <span className="sr-only">
                    {statusLabel(item.status)} · {formatNumber(item.balance)} {item.unit}
                  </span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon="fa-filter-circle-xmark"
              title="ไม่พบรายการตามตัวกรอง"
              description="ลองเปลี่ยนหมวดหรือล้างตัวกรองเพื่อดูแผนผังทั้งหมด"
              action={
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  ล้างตัวกรอง
                </button>
              }
            />
          ) : null}
        </div>

        <aside className="health-column">
          <div className="health-card">
            <div className="health-head">
              <h2>สถานะวัสดุ</h2>
              <p>สัดส่วนรายการปกติ · ใกล้หมด · หมด</p>
            </div>
            <div className="health-ring-wrap">
              <div className="health-ring">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="52" fill="transparent" stroke="#1b3d46" strokeWidth="10" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="transparent"
                    stroke="#19a48f"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${normalLength} ${circumference}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="transparent"
                    stroke="#e6a41b"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${lowLength} ${circumference}`}
                    strokeDashoffset={-normalLength}
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="transparent"
                    stroke="#d2545f"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${outLength} ${circumference}`}
                    strokeDashoffset={-(normalLength + lowLength)}
                  />
                </svg>
                <div className="health-ring-center">
                  <strong>{stats.normalPct}%</strong>
                  <span>ปกติ</span>
                </div>
              </div>
            </div>
            <div className="health-legend">
              <span>
                <i className="dot dot-normal" aria-hidden="true" /> ปกติ <strong>{stats.normal}</strong>
              </span>
              <span>
                <i className="dot dot-low" aria-hidden="true" /> ใกล้หมด <strong>{stats.low}</strong>
              </span>
              <span>
                <i className="dot dot-out" aria-hidden="true" /> หมด <strong>{stats.out}</strong>
              </span>
            </div>
            <p className="health-foot">
              {stats.normal} จาก {stats.total} รายการอยู่ในเกณฑ์ปกติ
            </p>
          </div>

          <div className="value-card">
            <div>
              <span className="value-label">มูลค่าคงเหลือ</span>
              <strong>฿{formatMoney(stats.stockValue)}</strong>
            </div>
            <span className="value-meta">คำนวณจากคงเหลือ × ราคาต่อหน่วย</span>
          </div>
        </aside>
      </section>

    </div>
  );
}
