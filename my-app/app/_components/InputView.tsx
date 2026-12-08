"use client";

import { useMemo, useRef, useState } from "react";
import type { InputRecord, InventoryItem } from "../_lib/types";
import {
  cx,
  formatMoney,
  formatNumber,
  thaiDate,
  thaiDateTime,
  todayInputValue,
} from "../_lib/format";
import {
  EmptyState,
  Field,
  MovementReceipt,
  PageHead,
  PanelHead,
  PartPicker,
  QuantityStepper,
  SearchField,
  StatusBadge,
  SystemTag,
} from "./ui";
import type { SharedViewProps } from "./view-types";

interface InputViewProps extends SharedViewProps {
  onStartAssembly: () => void;
  onOpenReceive: (item: InventoryItem) => void;
}

export function InputView({
  data,
  recorder,
  setRecorder,
  submitMovement,
  onNavigate,
  onSelectItem,
  onToast,
  prefill,
  onStartAssembly,
}: InputViewProps) {
  const inventory = data.inventory;
  const prefillItem =
    prefill?.view === "input" ? inventory.find((item) => item.code === prefill.code) : undefined;
  const [date, setDate] = useState(todayInputValue());
  const [itemCode, setItemCode] = useState(prefillItem?.code ?? "");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState(prefillItem?.price ? String(prefillItem.price) : "");
  const [po, setPo] = useState("");
  const [vendor, setVendor] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<InputRecord | null>(null);
  const [historySearch, setHistorySearch] = useState("");
  const qtyRef = useRef<HTMLInputElement | null>(null);

  const selectedItem = useMemo(
    () => inventory.find((item) => item.code === itemCode),
    [inventory, itemCode],
  );

  const qtyNumber = parseFloat(qty || "0") || 0;
  const priceNumber = parseFloat(price || "0") || 0;
  const total = qtyNumber * priceNumber;
  const balanceAfter = selectedItem ? selectedItem.balance + qtyNumber : 0;
  const afterStatus = selectedItem
    ? balanceAfter <= 0
      ? "Out"
      : balanceAfter < selectedItem.min
        ? "Low"
        : "Normal"
    : "Normal";

  const handleItemChange = (code: string) => {
    const item = inventory.find((candidate) => candidate.code === code);
    setItemCode(code);
    setErrors((current) => ({ ...current, item: "", qty: "" }));
    setSubmitError(null);
    setLastSaved(null);
    setPrice(item?.price ? String(item.price) : "");
    window.setTimeout(() => qtyRef.current?.focus(), 80);
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!recorder.trim()) next.recorder = "ระบุชื่อผู้บันทึกก่อนบันทึก";
    if (!selectedItem) next.item = "เลือกรายการอะไหล่ที่รับเข้า";
    if (!qty.trim() || qtyNumber <= 0) next.qty = "จำนวนรับเข้าต้องมากกว่า 0";
    if (price.trim() && priceNumber < 0) next.price = "ราคาต่อหน่วยต้องไม่ติดลบ";
    if (!date) next.date = "เลือกวันที่รับเข้า";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    if (!validate() || !selectedItem) return;
    setSaving(true);
    try {
      const response = await submitMovement({
        type: "input",
        date,
        itemCode: selectedItem.code,
        qty: qtyNumber,
        unitPrice: priceNumber,
        po: po.trim(),
        vendor: vendor.trim(),
        note: note.trim(),
        recorder: recorder.trim(),
      });
      const record = response.result?.input as InputRecord | undefined;
      if (record) setLastSaved(record);
      setItemCode("");
      setQty("");
      setPrice("");
      setNote("");
      setErrors({});
      setDate(todayInputValue());
    } catch (error) {
      const message = error instanceof Error ? error.message : "บันทึกไม่สำเร็จ";
      setSubmitError(message);
      onToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const term = historySearch.trim().toLowerCase();
    return data.inputs
      .filter((record) => {
        if (!term) return true;
        return (
          record.itemCode.toLowerCase().includes(term) ||
          record.itemShort.toLowerCase().includes(term) ||
          record.itemName.toLowerCase().includes(term) ||
          record.recorder.toLowerCase().includes(term) ||
          record.po.toLowerCase().includes(term) ||
          record.vendor.toLowerCase().includes(term)
        );
      })
      .slice(0, 30);
  }, [data.inputs, historySearch]);

  const historyQty = filteredHistory.reduce((sum, record) => sum + record.qty, 0);

  return (
    <div className="view-stack">
      <PageHead
        title="รับของเข้าคลัง"
        description="รับ Hose, Fitting หรือ Sleeve — ปรับยอดคงเหลือและมูลค่าในระบบทันที"
        meta={
          <>
            <span className="head-fact">
              <i className="fa-solid fa-user-pen" aria-hidden="true" />
              ผู้บันทึก: {recorder || "ยังไม่ได้ระบุ"}
            </span>
            <span className="head-fact">
              <i className="fa-solid fa-clock" aria-hidden="true" />
              ใช้เวลาประมาณ 1 นาทีต่อใบ
            </span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => onNavigate("inventory")}>
              ดูคลังอะไหล่
            </button>
            <button type="button" className="btn btn-secondary" onClick={onStartAssembly}>
              <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" /> เปิดงานประกอบ
            </button>
          </>
        }
      />

      <div className="work-grid">
        <form className="surface form-surface" onSubmit={handleSubmit} noValidate>
          <div className="form-sheet-head">
            <div>
              <h2>ใบรับของเข้า</h2>
              <p>กรอกครั้งเดียว — ระบบปรับยอดและเก็บประวัติให้</p>
            </div>
            <span className="stamp stamp-teal">รับเข้า</span>
          </div>

          <div className="form-body">
            {submitError ? (
              <div className="inline-error" role="alert">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {submitError}
              </div>
            ) : null}

            <section className="form-section">
              <div className="form-section-head">
                <h3>รายการอะไหล่</h3>
                <span>เลือกจากคลัง หรือยิงบาร์โค้ดที่ช่องค้นหา</span>
              </div>
              <PartPicker
                label="รหัส / รายการ"
                items={inventory}
                value={itemCode}
                onChange={handleItemChange}
                required
                invalid={Boolean(errors.item)}
                hint={errors.item}
                placeholder="ค้นหารหัส เช่น 4M, A8, S2 หรือชื่ออะไหล่…"
              />

              {selectedItem ? (
                <div className="part-context">
                  <div className="part-context-main">
                    <span className="code-chip code-chip-lg">{selectedItem.short}</span>
                    <div>
                      <strong>{selectedItem.name}</strong>
                      <span className="part-context-meta">
                        {selectedItem.code} · {selectedItem.pn} · <SystemTag system={selectedItem.system} />
                      </span>
                    </div>
                  </div>
                  <div className="part-context-stats">
                    <span>
                      <small>คงเหลือตอนนี้</small>
                      <strong>
                        {formatNumber(selectedItem.balance)} <em>{selectedItem.unit}</em>
                      </strong>
                    </span>
                    <span>
                      <small>หลังรับเข้า</small>
                      <strong className="text-teal">
                        {formatNumber(balanceAfter)} <em>{selectedItem.unit}</em>
                      </strong>
                    </span>
                    <span>
                      <small>MIN / MAX</small>
                      <strong>
                        {formatNumber(selectedItem.min)} / {formatNumber(selectedItem.max)}
                      </strong>
                    </span>
                    <StatusBadge status={afterStatus} compact />
                  </div>
                </div>
              ) : (
                <div className="field-placeholder">
                  <i className="fa-solid fa-arrow-up" aria-hidden="true" />
                  เลือกอะไหล่ก่อน เพื่อดูยอดคงเหลือและคำนวณยอดหลังรับเข้า
                </div>
              )}
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <h3>จำนวนและราคา</h3>
                <span>ราคาต่อหน่วยเว้น 0 ได้ถ้ายังไม่ทราบ</span>
              </div>
              <div className="form-grid">
                <Field label="วันที่รับเข้า" htmlFor="input-date" required>
                  <input
                    id="input-date"
                    className={cx("input", errors.date && "is-invalid")}
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                  <span className="field-alt">{thaiDate(date)}</span>
                </Field>

                <Field
                  label="จำนวนรับเข้า"
                  htmlFor="input-qty"
                  required
                  hint={errors.qty || (selectedItem ? selectedItem.unit : undefined)}
                >
                  <QuantityStepper
                    id="input-qty"
                    inputRef={qtyRef}
                    value={qty}
                    onChange={(value) => {
                      setQty(value);
                      setErrors((current) => ({ ...current, qty: "" }));
                    }}
                    unit={selectedItem?.unit}
                    step={selectedItem?.unit === "เมตร" ? 0.1 : 1}
                    ariaLabel="จำนวนรับเข้า"
                  />
                  {errors.qty ? <span className="field-error">{errors.qty}</span> : null}
                </Field>

                <Field label="ราคาต่อหน่วย (บาท)" htmlFor="input-price" hint={errors.price}>
                  <div className="money-input">
                    <span aria-hidden="true">฿</span>
                    <input
                      id="input-price"
                      className={cx("input", errors.price && "is-invalid")}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  {errors.price ? <span className="field-error">{errors.price}</span> : null}
                </Field>

                <Field label="ราคารวม" htmlFor="input-total">
                  <div className="readonly-total" id="input-total">
                    <span>฿</span>
                    <strong>{formatMoney(total)}</strong>
                  </div>
                </Field>
              </div>
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <h3>เอกสารและผู้ขาย</h3>
                <span>ช่วยให้ตามเอกสารได้เมื่อต้องตรวจย้อนหลัง</span>
              </div>
              <div className="form-grid">
                <Field label="เลขที่ PO" htmlFor="input-po">
                  <input
                    id="input-po"
                    className="input"
                    value={po}
                    onChange={(event) => setPo(event.target.value)}
                    placeholder="เช่น PO-69/1124"
                  />
                </Field>
                <Field label="ร้าน / ผู้ขาย" htmlFor="input-vendor">
                  <input
                    id="input-vendor"
                    className="input"
                    value={vendor}
                    onChange={(event) => setVendor(event.target.value)}
                    placeholder="ชื่อร้านหรือผู้ส่งของ"
                  />
                </Field>
                <Field label="หมายเหตุ" htmlFor="input-note" className="field-span-2">
                  <textarea
                    id="input-note"
                    className="input textarea"
                    rows={2}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="เช่น ของมาแทนรายการที่ขาด, ตรวจรับครบแล้ว"
                  />
                </Field>
              </div>
            </section>

            <section className="form-section form-section-recorder">
              <Field
                label="ผู้บันทึก"
                htmlFor="input-recorder"
                required
                hint={errors.recorder || "ชื่อนี้จะติดไปกับทุกรายการที่บันทึก"}
              >
                <div className="recorder-input">
                  <i className="fa-solid fa-user-pen" aria-hidden="true" />
                  <input
                    id="input-recorder"
                    className={cx("input", errors.recorder && "is-invalid")}
                    value={recorder}
                    onChange={(event) => setRecorder(event.target.value)}
                    placeholder="ชื่อผู้บันทึก"
                    autoComplete="name"
                    maxLength={80}
                  />
                </div>
                {errors.recorder ? <span className="field-error">{errors.recorder}</span> : null}
              </Field>
            </section>
          </div>

          {lastSaved ? (
            <MovementReceipt
              title="บันทึกรับเข้าแล้ว"
              reference={`IN-${String(lastSaved.seq).padStart(4, "0")}`}
              timestamp={thaiDateTime(lastSaved.createdAt || lastSaved.date)}
              recorder={lastSaved.recorder}
              tone="in"
              lines={[
                {
                  code: lastSaved.itemShort,
                  name: lastSaved.itemName,
                  qty: lastSaved.qty,
                  unit: lastSaved.unit,
                  before: lastSaved.balanceAfter - lastSaved.qty,
                  after: lastSaved.balanceAfter,
                  direction: "in",
                },
              ]}
              actions={
                <>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setLastSaved(null)}
                  >
                    ปิดใบรับ
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const item = inventory.find((candidate) => candidate.code === lastSaved.itemCode);
                      if (item) onSelectItem(item);
                    }}
                  >
                    <i className="fa-solid fa-up-right-from-square" aria-hidden="true" /> เปิดรายการ
                  </button>
                </>
              }
            />
          ) : null}

          <div className="form-save-bar">
            <div className="save-total">
              {selectedItem ? (
                <>
                  <span>ยอดรับเข้ารวม</span>
                  <strong>฿{formatMoney(total)}</strong>
                  <small>
                    {qtyNumber
                      ? `${formatNumber(qtyNumber)} ${selectedItem.unit}`
                      : "ยังไม่ได้ระบุจำนวน"}
                  </small>
                </>
              ) : (
                <>
                  <span>ใบใหม่</span>
                  <strong>ยังไม่ได้เลือกรายการ</strong>
                  <small>เลือกรหัสอะไหล่เพื่อเริ่มใบรับเข้า</small>
                </>
              )}
            </div>
            <div className="save-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setItemCode("");
                  setQty("");
                  setPrice("");
                  setNote("");
                  setErrors({});
                  setSubmitError(null);
                  setLastSaved(null);
                }}
              >
                ล้างฟอร์ม
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                {saving ? (
                  <>
                    <i className="fa-solid fa-circle-notch is-spinning" aria-hidden="true" /> กำลังบันทึก…
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" aria-hidden="true" /> บันทึกรับเข้า
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        <aside className="surface history-panel">
          <PanelHead
            title="รับเข้าล่าสุด"
            subtitle="ประวัติจากชีตเดียวกับที่ทีมใช้อยู่"
            actions={<span className="panel-count">{formatNumber(data.inputs.length)} ใบ</span>}
          />
          <div className="history-toolbar">
            <SearchField
              value={historySearch}
              onChange={setHistorySearch}
              placeholder="ค้นหารหัส, ชื่อ, PO, ผู้บันทึก…"
              label="ค้นหาประวัติรับเข้า"
            />
          </div>
          <div className="history-summary">
            <span>
              {formatNumber(filteredHistory.length)} รายการ · {formatNumber(historyQty)} หน่วย
            </span>
            {historySearch ? (
              <button type="button" className="text-button" onClick={() => setHistorySearch("")}>
                ล้างค้นหา
              </button>
            ) : null}
          </div>
          <div className="history-list">
            {filteredHistory.length > 0 ? (
              filteredHistory.map((record) => (
                <button
                  type="button"
                  key={record.id}
                  className="history-item"
                  onClick={() => {
                    const item = inventory.find((candidate) => candidate.code === record.itemCode);
                    if (item) onSelectItem(item);
                  }}
                >
                  <span className="history-mark history-mark-in">
                    <i className="fa-solid fa-arrow-down" aria-hidden="true" />
                  </span>
                  <span className="history-body">
                    <span className="history-top">
                      <code>{record.itemShort}</code>
                      <strong>
                        +{formatNumber(record.qty)} {record.unit}
                      </strong>
                    </span>
                    <span className="history-name">{record.itemName}</span>
                    <span className="history-meta">
                      {thaiDateTime(record.date)} · {record.recorder}
                    </span>
                    <span className="history-sub">
                      คงเหลือ {formatNumber(record.balanceAfter)}
                      {record.po ? ` · ${record.po}` : ""}
                      {record.vendor ? ` · ${record.vendor}` : ""}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <EmptyState
                compact
                icon="fa-inbox"
                title={historySearch ? "ไม่พบประวัติที่ค้นหา" : "ยังไม่มีประวัติรับเข้า"}
                description={
                  historySearch
                    ? "ลองใช้รหัสหรือชื่ออะไหล่ที่สั้นลง"
                    : "เมื่อบันทึกใบแรก ประวัติจะแสดงที่นี่ทันที"
                }
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
