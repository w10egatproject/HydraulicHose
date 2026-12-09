"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  CountLine,
  InputRecord,
  InventoryItem,
  OutputRecord,
  PrintCheckSession,
} from "../_lib/types";
import { barcodeUrl, cx, formatMoney, formatNumber, thaiDateTime } from "../_lib/format";
import { MiniBar, StatusBadge, SystemTag } from "./ui";

interface ItemDrawerProps {
  item: InventoryItem;
  inventory: InventoryItem[];
  inputs: InputRecord[];
  outputs: OutputRecord[];
  counts: PrintCheckSession[];
  onClose: () => void;
  onReceive: (item: InventoryItem) => void;
  onAssemble: (item: InventoryItem) => void;
}

interface Movement {
  id: string;
  kind: "input" | "output" | "count";
  date: string;
  title: string;
  detail: string;
  qty: string;
  recorder: string;
}

export function ItemDrawer({
  item,
  inventory,
  inputs,
  outputs,
  counts,
  onClose,
  onReceive,
  onAssemble,
}: ItemDrawerProps) {
  const [barcodeFailed, setBarcodeFailed] = useState(false);
  const [barcodeLoading, setBarcodeLoading] = useState(true);
  const [photoOpen, setPhotoOpen] = useState(false);
  const photoOpenRef = useRef(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    photoOpenRef.current = photoOpen;
  }, [photoOpen]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => closeRef.current?.focus(), 80);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Escape closes the photo first, then the detail panel.
      if (photoOpenRef.current) {
        setPhotoOpen(false);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const movements = useMemo(() => {
    const list: Movement[] = [];

    inputs.forEach((record) => {
      if (record.itemCode !== item.code) return;
      list.push({
        id: `in-${record.id}`,
        kind: "input",
        date: record.date,
        title: "รับเข้า",
        detail: record.po || record.vendor || "ใบรับเข้า",
        qty: `+${formatNumber(record.qty)} ${record.unit}`,
        recorder: record.recorder,
      });
    });

    outputs.forEach((record) => {
      const entries: Array<[string, number | undefined]> = [
        [record.hoseCode, record.hoseCode === item.code ? record.hoseQty : undefined],
        [record.fitting1Code, record.fitting1Code === item.code ? record.fitting1Qty : undefined],
        [record.fitting2Code, record.fitting2Code === item.code ? record.fitting2Qty : undefined],
        [record.sleeveCode, record.sleeveCode === item.code ? record.sleeveQty : undefined],
      ];
      entries.forEach(([code, qty]) => {
        if (code !== item.code || !qty) return;
        list.push({
          id: `out-${record.id}-${code}`,
          kind: "output",
          date: record.date,
          title: `ประกอบ ${record.code}`,
          detail: record.workOrder || record.department || record.purpose || "งานประกอบ",
          qty: `−${formatNumber(qty)} ${item.unit}`,
          recorder: record.recorder || "—",
        });
      });
    });

    counts.forEach((session) => {
      const line: CountLine | undefined = session.lines.find((entry) => entry.code === item.code);
      if (!line || line.counted === null) return;
      list.push({
        id: `count-${session.id}`,
        kind: "count",
        date: session.date,
        title: "นับสต็อก",
        detail: session.adjust ? "ปรับยอดตามผลนับ" : "บันทึกผลนับ",
        qty: `${line.difference && line.difference > 0 ? "+" : ""}${formatNumber(line.difference ?? 0)}`,
        recorder: session.recorder,
      });
    });

    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 8);
  }, [inputs, outputs, counts, item]);

  const related = useMemo(
    () =>
      inventory
        .filter(
          (candidate) =>
            candidate.code !== item.code &&
            candidate.system === item.system &&
            candidate.balance > candidate.min,
        )
        .slice(0, 3),
    [inventory, item],
  );

  const barcodeSrc = barcodeUrl(item.code, item.barcode);

  return (
    <>
    <div className="drawer-backdrop item-drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer item-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-drawer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-head item-drawer-head">
          <div>
            <h2 id="item-drawer-title">{item.name}</h2>
            <div className="item-head-tags">
              <SystemTag system={item.system} />
              <StatusBadge status={item.status} />
              <span className="tag-neutral">{item.unit}</span>
            </div>
          </div>
          <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="ปิดรายละเอียด">
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body item-drawer-body">
          <div className="item-drawer-main">
          <div className="item-code-block">
            <span className="code-chip code-chip-xl">{item.short}</span>
            <div>
              <code>{item.code}</code>
              <span>P/N {item.pn}</span>
            </div>
            {item.location ? <span className="item-location">ที่ตั้ง {item.location}</span> : null}
          </div>

          {item.image ? (
            <button
              type="button"
              className="item-photo"
              onClick={() => setPhotoOpen(true)}
              aria-label="ดูรูปสินค้าขนาดเต็ม"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={item.name} loading="eager" />
              <span className="item-photo-zoom">
                <i className="fa-solid fa-magnifying-glass-plus" aria-hidden="true" /> ดูรูปเต็ม
              </span>
            </button>
          ) : null}

          <div className="item-stats">
            <div className="item-stat item-stat-main">
              <span>คงเหลือ</span>
              <strong>{formatNumber(item.balance)}</strong>
              <small>{item.unit}</small>
            </div>
            <div className="item-stat">
              <span>MIN</span>
              <strong>{formatNumber(item.min)}</strong>
            </div>
            <div className="item-stat">
              <span>MAX</span>
              <strong>{formatNumber(item.max)}</strong>
            </div>
            <div className="item-stat">
              <span>มูลค่า</span>
              <strong>฿{formatMoney(item.balance * item.price)}</strong>
            </div>
          </div>

          <MiniBar value={item.balance} max={item.max} status={item.status} />
          <div className="item-stock-line">
            <span>
              รับเข้าสะสม {formatNumber(item.received)} {item.unit}
            </span>
            <span>
              เบิกออกสะสม {formatNumber(item.issued)} {item.unit}
            </span>
            {item.incoming > 0 ? <span>รอรับของ {formatNumber(item.incoming)}</span> : null}
          </div>

          {item.status !== "Normal" ? (
            <div className={cx("item-alert", item.status === "Out" ? "item-alert-out" : "item-alert-low")}>
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              <span>
                {item.status === "Out"
                  ? "รายการนี้ไม่เหลือในระบบ — ตรวจรับของเข้าหรือยืนยันยอดด้วยการนับสต็อก"
                  : `ต่ำกว่า MIN อยู่ ${formatNumber(item.min - item.balance)} ${item.unit} — ควรรับเข้าหรือสั่งเพิ่ม`}
              </span>
            </div>
          ) : null}

          <div className="barcode-panel">
            <div className="barcode-head">
              <span>บาร์โค้ดสำหรับติดชั้นวาง</span>
              <span>{item.code}</span>
            </div>
            <div className="barcode-frame">
              {barcodeLoading && !barcodeFailed ? (
                <div className="barcode-loading" aria-live="polite">
                  <i className="fa-solid fa-circle-notch is-spinning" aria-hidden="true" /> กำลังโหลดบาร์โค้ด…
                </div>
              ) : null}
              {!barcodeFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={barcodeSrc}
                  alt={`บาร์โค้ด ${item.code}`}
                  className={cx("barcode-image", barcodeLoading && "is-loading")}
                  onLoad={() => setBarcodeLoading(false)}
                  onError={() => {
                    setBarcodeLoading(false);
                    setBarcodeFailed(true);
                  }}
                />
              ) : (
                <div className="barcode-fallback">
                  <span>{item.code}</span>
                  <small>โหลดภาพบาร์โค้ดไม่ได้ — ใช้รหัสด้านบนแทน</small>
                </div>
              )}
            </div>
            <span className="barcode-code-line">{item.code}</span>
          </div>

          {item.note || item.action !== "-" ? (
            <div className="item-note">
              <i className="fa-solid fa-note-sticky" aria-hidden="true" />
              <div>
                {item.note ? <span>{item.note}</span> : null}
                {item.action !== "-" ? <strong>{item.action}</strong> : null}
              </div>
            </div>
          ) : null}

          </div>

          <div className="item-drawer-side">
          <section className="item-history">
            <div className="item-section-head">
              <h3>ความเคลื่อนไหวของรายการนี้</h3>
              <span>{movements.length ? `${movements.length} รายการล่าสุด` : "ยังไม่มีประวัติ"}</span>
            </div>
            <div className="item-movement-list">
              {movements.length > 0 ? (
                movements.map((movement) => (
                  <div key={movement.id} className={cx("item-movement", `movement-${movement.kind}`)}>
                    <span className="movement-icon">
                      <i
                        className={cx(
                          "fa-solid",
                          movement.kind === "input"
                            ? "fa-arrow-down"
                            : movement.kind === "output"
                              ? "fa-screwdriver-wrench"
                              : "fa-clipboard-check",
                        )}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="movement-main">
                      <strong>{movement.title}</strong>
                      <small>{movement.detail}</small>
                      <span className="movement-meta">
                        {thaiDateTime(movement.date)} · {movement.recorder}
                      </span>
                    </span>
                    <span className="movement-qty">{movement.qty}</span>
                  </div>
                ))
              ) : (
                <p className="movement-empty">ยังไม่มีความเคลื่อนไหวของรายการนี้ในประวัติที่โหลดมา</p>
              )}
            </div>
          </section>

          {related.length > 0 ? (
            <section className="item-related">
              <div className="item-section-head">
                <h3>รายการใกล้เคียง</h3>
                <span>หมวดเดียวกัน</span>
              </div>
              <div className="related-list">
                {related.map((candidate) => (
                  <span key={candidate.code} className="related-chip">
                    <span className="code-chip">{candidate.short}</span>
                    <strong>{formatNumber(candidate.balance)}</strong>
                    <small>{candidate.unit}</small>
                  </span>
                ))}
              </div>
            </section>
          ) : null}
          </div>
        </div>

        <div className="drawer-actions item-drawer-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onReceive(item)}>
            <i className="fa-solid fa-arrow-down" aria-hidden="true" /> รับเข้า
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onAssemble(item)}>
            <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" /> เปิดงานประกอบ
          </button>
        </div>
      </aside>
    </div>

    {photoOpen && item.image ? (
      <div
        className="photo-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={`รูปสินค้า ${item.name}`}
        onClick={() => setPhotoOpen(false)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.image} alt={item.name} onClick={(event) => event.stopPropagation()} />
        <button
          type="button"
          className="photo-viewer-close"
          onClick={() => setPhotoOpen(false)}
          aria-label="ปิดรูป"
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
    ) : null}
    </>
  );
}
