"use client";

import { useMemo, useRef, useState } from "react";
import type { InventoryItem, OutputRecord } from "../_lib/types";
import {
  buildAssemblyCode,
  cx,
  formatMoney,
  formatNumber,
  isFitting,
  isHose,
  isSleeve,
  statusFromBalance,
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

interface OutputViewProps extends SharedViewProps {
  onOpenReceive: (item: InventoryItem) => void;
}

const ANGLES = ["0", "22", "45", "90"] as const;
const DEPARTMENTS = ["หบต", "หบย", "หบย-ช", "เจาะสำรวจ", "ซ่อมบำรุง"];
const PURPOSES = ["W14เบิกทำงาน", "ซ่อมบำรุง", "งานด่วน", "สำรองคลัง"];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

type SavedImpact = {
  code: string;
  name: string;
  qty: number;
  unit: string;
  before: number;
  after: number;
};

async function compressImage(file: File): Promise<string> {
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("รูปใหญ่เกิน 12 MB — เลือกรูปที่เล็กลง");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("เปิดไฟล์รูปไม่ได้"));
    });
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("เบราว์เซอร์ไม่รองรับการย่อรูป");
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function OutputView({
  data,
  recorder,
  setRecorder,
  submitMovement,
  onNavigate,
  onPrintTicket,
  onToast,
  prefill,
  onOpenReceive,
}: OutputViewProps) {
  const inventory = data.inventory;
  const prefillItem =
    prefill?.view === "output" ? inventory.find((item) => item.code === prefill.code) : undefined;
  const prefillHose = prefillItem && isHose(prefillItem) ? prefillItem : undefined;
  const prefillFitting = prefillItem && isFitting(prefillItem) ? prefillItem : undefined;
  const prefillSleeve = prefillItem && isSleeve(prefillItem) ? prefillItem : undefined;
  const [date, setDate] = useState(todayInputValue());
  const [hoseCode, setHoseCode] = useState(prefillHose?.code ?? "");
  const [hoseQty, setHoseQty] = useState(prefillHose ? "1" : "1");
  const [fitting1Code, setFitting1Code] = useState(prefillFitting?.code ?? "");
  const [fitting1Qty, setFitting1Qty] = useState("1");
  const [fitting2Code, setFitting2Code] = useState("");
  const [fitting2Qty, setFitting2Qty] = useState("1");
  const [sleeveCode, setSleeveCode] = useState(prefillSleeve?.code ?? "");
  const [sleeveQty, setSleeveQty] = useState(prefillSleeve ? "2" : "2");
  const [angle, setAngle] = useState<string>("0");
  const [department, setDepartment] = useState("");
  const [workOrder, setWorkOrder] = useState("");
  const [purpose, setPurpose] = useState("W14เบิกทำงาน");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoDragging, setPhotoDragging] = useState(false);
  const [customCode, setCustomCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<OutputRecord | null>(null);
  const [lastImpact, setLastImpact] = useState<SavedImpact[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hose = useMemo(() => inventory.find((item) => item.code === hoseCode), [inventory, hoseCode]);
  const fitting1 = useMemo(
    () => inventory.find((item) => item.code === fitting1Code),
    [inventory, fitting1Code],
  );
  const fitting2 = useMemo(
    () => inventory.find((item) => item.code === fitting2Code),
    [inventory, fitting2Code],
  );
  const sleeve = useMemo(
    () => inventory.find((item) => item.code === sleeveCode),
    [inventory, sleeveCode],
  );

  const generatedCode = useMemo(
    () =>
      hose
        ? buildAssemblyCode({
            date,
            hoseShort: hose.short,
            fitting1Short: fitting1?.short ?? "",
            fitting2Short: fitting2?.short ?? "",
            angle,
          })
        : "",
    [date, hose, fitting1?.short, fitting2?.short, angle],
  );
  const assemblyCode = customCode ?? generatedCode;

  const numeric = (value: string) => parseFloat(value || "0") || 0;

  const impacts = useMemo(() => {
    const rows: Array<{
      label: string;
      item: InventoryItem;
      qty: number;
    }> = [];
    if (hose) rows.push({ label: "Hose", item: hose, qty: numeric(hoseQty) });
    if (fitting1) rows.push({ label: "Fitting 1", item: fitting1, qty: numeric(fitting1Qty) });
    if (fitting2) rows.push({ label: "Fitting 2", item: fitting2, qty: numeric(fitting2Qty) });
    if (sleeve) rows.push({ label: "Sleeve", item: sleeve, qty: numeric(sleeveQty) });

    // Fitting 1 and Fitting 2 can be the same part. The sheet deducts one
    // combined quantity, so the preview must show that same combined stock line.
    const grouped = new Map<string, { item: InventoryItem; qty: number; labels: string[] }>();
    rows.forEach((row) => {
      const existing = grouped.get(row.item.code);
      if (existing) {
        existing.qty += row.qty;
        existing.labels.push(row.label);
      } else {
        grouped.set(row.item.code, {
          item: row.item,
          qty: row.qty,
          labels: [row.label],
        });
      }
    });

    return [...grouped.values()].map((row) => {
      const after = row.item.balance - row.qty;
      return {
        key: row.item.code,
        label: row.labels.join(" + "),
        item: row.item,
        qty: row.qty,
        unit: row.item.unit,
        after,
        enough: after >= 0,
        status: statusFromBalance(after, row.item.min),
      };
    });
  }, [hose, fitting1, fitting2, sleeve, hoseQty, fitting1Qty, fitting2Qty, sleeveQty]);

  const hasShortage = impacts.some((impact) => !impact.enough);
  const totalValue = impacts.reduce((sum, impact) => sum + impact.qty * impact.item.price, 0);
  const totalPieces = impacts.length;

  const setCustom = (value: string) => {
    setCustomCode(value);
    setErrors((current) => ({ ...current, code: "" }));
  };

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      onToast("รองรับเฉพาะรูป JPG, PNG หรือ WEBP", "error");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      onToast("ไฟล์ใหญ่เกิน 10 MB — เลือกไฟล์ที่เล็กลง", "error");
      return;
    }
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImage(file);
      setPhoto(dataUrl);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "แนบรูปไม่สำเร็จ", "error");
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const resetForm = () => {
    setHoseCode("");
    setHoseQty("1");
    setFitting1Code("");
    setFitting1Qty("1");
    setFitting2Code("");
    setFitting2Qty("1");
    setSleeveCode("");
    setSleeveQty("2");
    setAngle("0");
    setDepartment("");
    setWorkOrder("");
    setPurpose("W14เบิกทำงาน");
    setNote("");
    setPhoto("");
    setCustomCode(null);
    setErrors({});
    setSubmitError(null);
    setDate(todayInputValue());
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!recorder.trim()) next.recorder = "ระบุชื่อผู้บันทึกก่อนบันทึก";
    if (!hose) next.hose = "เลือก Hose ที่ใช้ในงาน";
    if (!hoseQty.trim() || numeric(hoseQty) <= 0) next.hoseQty = "ระบุความยาวหรือจำนวน Hose";
    if (fitting1 && (!fitting1Qty.trim() || numeric(fitting1Qty) <= 0)) {
      next.fitting1Qty = "ระบุจำนวน Fitting 1";
    }
    if (fitting2 && (!fitting2Qty.trim() || numeric(fitting2Qty) <= 0)) {
      next.fitting2Qty = "ระบุจำนวน Fitting 2";
    }
    if (sleeve && (!sleeveQty.trim() || numeric(sleeveQty) <= 0)) {
      next.sleeveQty = "ระบุจำนวน Sleeve";
    }
    if (hose && numeric(hoseQty) > hose.balance) {
      next.hoseQty = `คงเหลือ ${formatNumber(hose.balance)} ${hose.unit} ไม่พอ`;
    }
    if (fitting1 && numeric(fitting1Qty) > fitting1.balance) {
      next.fitting1Qty = `คงเหลือ ${formatNumber(fitting1.balance)} ไม่พอ`;
    }
    if (fitting2 && numeric(fitting2Qty) > fitting2.balance) {
      next.fitting2Qty = `คงเหลือ ${formatNumber(fitting2.balance)} ไม่พอ`;
    }
    if (sleeve && numeric(sleeveQty) > sleeve.balance) {
      next.sleeveQty = `คงเหลือ ${formatNumber(sleeve.balance)} ไม่พอ`;
    }
    if (!assemblyCode.trim()) next.code = "รหัสงานว่าง — กดสร้างรหัสใหม่";
    if (!date) next.date = "เลือกวันที่ผลิต";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    if (hasShortage) {
      setSubmitError("สต็อกบางรายการไม่พอ — ตรวจผลกระทบด้านล่างก่อนบันทึก");
      return;
    }
    if (!validate() || !hose) return;
    const impactSnapshot: SavedImpact[] = impacts.map((impact) => ({
      code: impact.item.short,
      name: `${impact.label} · ${impact.item.name}`,
      qty: impact.qty,
      unit: impact.unit,
      before: impact.item.balance,
      after: impact.after,
    }));
    setSaving(true);
    try {
      const response = await submitMovement({
        type: "output",
        date,
        code: assemblyCode.trim(),
        hoseCode: hose.code,
        hoseQty: numeric(hoseQty),
        fitting1Code: fitting1?.code ?? "",
        fitting1Qty: fitting1 ? numeric(fitting1Qty) : 0,
        fitting2Code: fitting2?.code ?? "",
        fitting2Qty: fitting2 ? numeric(fitting2Qty) : 0,
        sleeveCode: sleeve?.code ?? "",
        sleeveQty: sleeve ? numeric(sleeveQty) : 0,
        angle,
        department: department.trim(),
        workOrder: workOrder.trim(),
        purpose: purpose.trim(),
        note: note.trim(),
        recorder: recorder.trim(),
        photoDataUrl: photo,
      });
      const record = response.result?.output as OutputRecord | undefined;
      if (record) {
        setLastSaved(record);
        setLastImpact(impactSnapshot);
      }
      resetForm();
    } catch (error) {
      const message = error instanceof Error ? error.message : "บันทึกไม่สำเร็จ";
      setSubmitError(message);
      onToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const sleeveSuggestion = useMemo(() => {
    const f1 = fitting1 ? numeric(fitting1Qty) : 0;
    const f2 = fitting2 ? numeric(fitting2Qty) : 0;
    return Math.max(1, f1 + f2 || 1);
  }, [fitting1, fitting2, fitting1Qty, fitting2Qty]);

  const filteredHistory = useMemo(() => {
    const term = historySearch.trim().toLowerCase();
    return data.outputs
      .filter((record) => {
        if (!term) return true;
        return [
          record.code,
          record.hoseCode,
          record.fitting1Code,
          record.fitting2Code,
          record.sleeveCode,
          record.department,
          record.workOrder,
          record.recorder,
          record.purpose,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 20);
  }, [data.outputs, historySearch]);

  const todayCount = data.outputs.filter((record) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(record.date)) ===
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  ).length;

  return (
    <div className="view-stack">
      <PageHead
        title="เบิก / ประกอบสายไฮดรอลิก"
        description="เลือก Hose, Fitting, Sleeve — เห็นผลกระทบและตัดยอดทั้งใบงาน"
        meta={
          <>
            <span className="head-fact">
              <i className="fa-solid fa-user-pen" aria-hidden="true" />
              ผู้บันทึก: {recorder || "ยังไม่ได้ระบุ"}
            </span>
            <span className="head-fact">
              <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true" />
              งานวันนี้ {formatNumber(todayCount)} ใบ
            </span>
            <span className={cx("head-fact", (!hose || hasShortage) && "head-fact-warn")}>
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              {hasShortage
                ? "มีรายการสต็อกไม่พอ"
                : !hose
                  ? "เริ่มเลือก Hose เพื่อเปิดใบงาน"
                  : "สต็อกพร้อมสำหรับใบงานนี้"}
            </span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => onNavigate("dashboard")}>
              กลับภาพรวม
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const firstShort = inventory.find((item) => item.status !== "Normal");
                if (firstShort) onOpenReceive(firstShort);
                else onNavigate("inventory");
              }}
            >
              <i className="fa-solid fa-arrow-down" aria-hidden="true" /> รับของเข้า
            </button>
          </>
        }
      />

      <div className="output-grid">
        <form className="surface form-surface assembly-form" onSubmit={handleSubmit} noValidate>
          <div className="form-sheet-head">
            <div>
              <h2>ใบประกอบสาย</h2>
              <p>งานหนึ่งใบตัดสต็อก Hose, Fitting 1, Fitting 2 และ Sleeve พร้อมกัน</p>
            </div>
            <span className={cx("stamp", hasShortage ? "stamp-red" : "stamp-amber")}>
              {hasShortage ? "สต็อกไม่พอ" : "พร้อมตัดสต็อก"}
            </span>
          </div>

          <div className="form-body">
            {submitError ? (
              <div className="inline-error" role="alert">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {submitError}
              </div>
            ) : null}

            <section className="form-section">
              <div className="form-section-head">
                <h3>1 · สายไฮดรอลิก</h3>
                <span>เลือกขนาดและระบุความยาวที่ใช้จริง</span>
              </div>
              <div className="assembly-row">
                <PartPicker
                  label="Hose / สายไฮดรอลิก"
                  items={inventory}
                  value={hoseCode}
                  onChange={(code) => {
                    setHoseCode(code);
                    const item = inventory.find((candidate) => candidate.code === code);
                    setHoseQty(item?.unit === "เมตร" ? "1" : "1");
                    setErrors((current) => ({ ...current, hose: "", hoseQty: "" }));
                    setLastSaved(null);
                    setLastImpact([]);
                  }}
                  filter={isHose}
                  required
                  invalid={Boolean(errors.hose)}
                  hint={errors.hose}
                  placeholder="ค้นหา Hose เช่น 4M, 16H, 24L…"
                />
                <Field label="ความยาว / จำนวน" htmlFor="hose-qty" required hint={errors.hoseQty}>
                  <QuantityStepper
                    id="hose-qty"
                    value={hoseQty}
                    onChange={(value) => {
                      setHoseQty(value);
                      setErrors((current) => ({ ...current, hoseQty: "" }));
                    }}
                    unit={hose?.unit ?? "เมตร"}
                    step={hose?.unit === "เมตร" ? 0.1 : 1}
                    ariaLabel="ความยาว Hose"
                  />
                  {errors.hoseQty ? <span className="field-error">{errors.hoseQty}</span> : null}
                </Field>
              </div>
              {hose ? (
                <div className="selected-part-line">
                  <span className="code-chip">{hose.short}</span>
                  <span>{hose.name}</span>
                  <SystemTag system={hose.system} />
                  <span className="selected-part-stock">
                    คงเหลือ {formatNumber(hose.balance)} {hose.unit}
                  </span>
                </div>
              ) : null}
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <h3>2 · Fitting</h3>
                <span>ใส่ได้ 2 ตัว — ช่องที่สองเว้นว่างได้</span>
              </div>
              <div className="fitter-row">
                <div className="fitter-slot">
                  <div className="fitter-slot-head">
                    <span>Fitting 1</span>
                    {fitting1 ? <StatusBadge status={fitting1.status} compact /> : <span>ยังไม่เลือก</span>}
                  </div>
                  <PartPicker
                    label="Fitting 1"
                    items={inventory}
                    value={fitting1Code}
                    onChange={(code) => {
                      setFitting1Code(code);
                      setErrors((current) => ({ ...current, fitting1Qty: "" }));
                    }}
                    filter={isFitting}
                    placeholder="ค้นหา Fitting เช่น A8, E12, M6…"
                    hideLabel
                  />
                  <QuantityStepper
                    value={fitting1Qty}
                    onChange={(value) => {
                      setFitting1Qty(value);
                      setErrors((current) => ({ ...current, fitting1Qty: "" }));
                    }}
                    unit={fitting1?.unit ?? "ชิ้น"}
                    step={1}
                    disabled={!fitting1}
                    ariaLabel="จำนวน Fitting 1"
                  />
                  {errors.fitting1Qty ? <span className="field-error">{errors.fitting1Qty}</span> : null}
                  {fitting1 ? (
                    <span className="fitter-stock">
                      คงเหลือ {formatNumber(fitting1.balance)} {fitting1.unit} · MIN{" "}
                      {formatNumber(fitting1.min)}
                    </span>
                  ) : null}
                </div>

                <div className="fitter-slot">
                  <div className="fitter-slot-head">
                    <span>Fitting 2</span>
                    {fitting2 ? <StatusBadge status={fitting2.status} compact /> : <span>ไม่ใช้</span>}
                  </div>
                  <PartPicker
                    label="Fitting 2"
                    items={inventory}
                    value={fitting2Code}
                    onChange={(code) => {
                      setFitting2Code(code);
                      setErrors((current) => ({ ...current, fitting2Qty: "" }));
                    }}
                    filter={isFitting}
                    placeholder="ถ้ามี Fitting ด้านที่สอง…"
                    hideLabel
                  />
                  <QuantityStepper
                    value={fitting2Qty}
                    onChange={(value) => {
                      setFitting2Qty(value);
                      setErrors((current) => ({ ...current, fitting2Qty: "" }));
                    }}
                    unit={fitting2?.unit ?? "ชิ้น"}
                    step={1}
                    disabled={!fitting2}
                    ariaLabel="จำนวน Fitting 2"
                  />
                  {errors.fitting2Qty ? <span className="field-error">{errors.fitting2Qty}</span> : null}
                  {fitting2 ? (
                    <span className="fitter-stock">
                      คงเหลือ {formatNumber(fitting2.balance)} {fitting2.unit} · MIN{" "}
                      {formatNumber(fitting2.min)}
                    </span>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <h3>3 · Sleeve และองศา</h3>
                <span>ปลอกย้ำต้องมีจำนวนสอดคล้องกับหัว Fitting</span>
              </div>
              <div className="assembly-row assembly-row-sleeve">
                <PartPicker
                  label="Sleeve / ปลอกย้ำ"
                  items={inventory}
                  value={sleeveCode}
                  onChange={(code) => {
                    setSleeveCode(code);
                    setSleeveQty(String(sleeveSuggestion));
                    setErrors((current) => ({ ...current, sleeveQty: "" }));
                  }}
                  filter={isSleeve}
                  placeholder="ค้นหา Sleeve เช่น S2, S15…"
                />
                <Field
                  label="จำนวน Sleeve"
                  htmlFor="sleeve-qty"
                  hint={
                    errors.sleeveQty ||
                    (sleeve ? `แนะนำ ${formatNumber(sleeveSuggestion)} ตามจำนวน Fitting` : undefined)
                  }
                >
                  <QuantityStepper
                    id="sleeve-qty"
                    value={sleeveQty}
                    onChange={(value) => {
                      setSleeveQty(value);
                      setErrors((current) => ({ ...current, sleeveQty: "" }));
                    }}
                    unit={sleeve?.unit ?? "ชิ้น"}
                    step={1}
                    disabled={!sleeve}
                    ariaLabel="จำนวน Sleeve"
                  />
                  {errors.sleeveQty ? <span className="field-error">{errors.sleeveQty}</span> : null}
                  {sleeve ? (
                    <button
                      type="button"
                      className="inline-suggest"
                      onClick={() => setSleeveQty(String(sleeveSuggestion))}
                    >
                      ใช้จำนวน {formatNumber(sleeveSuggestion)} ตาม Fitting
                    </button>
                  ) : null}
                </Field>
              </div>
              <div className="angle-field">
                <span className="field-label">องศา / มุมหัวสาย</span>
                <div className="angle-options" role="group" aria-label="องศาของหัวสาย">
                  {ANGLES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={cx("angle-button", angle === option && "is-active")}
                      onClick={() => setAngle(option)}
                      aria-pressed={angle === option}
                    >
                      {option}°
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <h3>4 · รายละเอียดงาน</h3>
                <span>ข้อมูลนี้จะพิมพ์บนใบงานและเก็บในแท็บ Output</span>
              </div>
              <div className="form-grid">
                <Field label="วันที่ผลิต" htmlFor="output-date" required hint={errors.date}>
                  <input
                    id="output-date"
                    className={cx("input", errors.date && "is-invalid")}
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                  <span className="field-alt">{thaiDate(date)}</span>
                </Field>
                <Field label="แผนก" htmlFor="output-department">
                  <input
                    id="output-department"
                    className="input"
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                    list="department-options"
                    placeholder="เช่น หบต, หบย"
                  />
                  <datalist id="department-options">
                    {DEPARTMENTS.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </Field>
                <Field label="W/O" htmlFor="output-wo">
                  <input
                    id="output-wo"
                    className="input"
                    value={workOrder}
                    onChange={(event) => setWorkOrder(event.target.value)}
                    placeholder="เช่น W14-1124"
                  />
                </Field>
                <Field label="เบิกใช้งาน" htmlFor="output-purpose">
                  <input
                    id="output-purpose"
                    className="input"
                    value={purpose}
                    onChange={(event) => setPurpose(event.target.value)}
                    list="purpose-options"
                    placeholder="เช่น W14เบิกทำงาน"
                  />
                  <datalist id="purpose-options">
                    {PURPOSES.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </Field>
                <Field label="หมายเหตุ" htmlFor="output-note" className="field-span-2">
                  <textarea
                    id="output-note"
                    className="input textarea"
                    rows={2}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="เช่น ประกอบหน้าเครื่อง, งานภาคสนาม"
                  />
                </Field>
              </div>

              <div className="photo-field">
                <div className="field-label">
                  <span>รูปงาน</span>
                  <span className="field-hint">ไม่บังคับ · ใช้เป็นหลักฐานประกอบงาน</span>
                </div>
                <div
                  className={cx("photo-drop", photo && "has-photo", photoDragging && "is-dragging")}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setPhotoDragging(true);
                  }}
                  onDragLeave={() => setPhotoDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setPhotoDragging(false);
                    void handlePhoto(event.dataTransfer.files?.[0]);
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={PHOTO_TYPES.join(",")}
                    className="sr-only"
                    onChange={(event) => void handlePhoto(event.target.files?.[0])}
                  />
                  {photo ? (
                    <>
                      <div className="photo-preview">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo} alt="รูปงานที่แนบ" />
                        <button type="button" onClick={() => setPhoto("")} aria-label="ลบรูป">
                          <i className="fa-solid fa-xmark" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="photo-drop-side">
                        <strong>แนบรูปแล้ว</strong>
                        <small>รูปถูกย่อและจะแนบไปกับใบงาน</small>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={photoBusy}
                        >
                          <i className={cx("fa-solid", photoBusy ? "fa-circle-notch is-spinning" : "fa-camera")} aria-hidden="true" />
                          เปลี่ยนรูป
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="photo-drop-action"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={photoBusy}
                    >
                      <span className="photo-drop-icon">
                        <i className={cx("fa-solid", photoBusy ? "fa-circle-notch is-spinning" : "fa-cloud-arrow-up")} aria-hidden="true" />
                      </span>
                      <strong>{photoBusy ? "กำลังแนบรูป…" : "คลิก หรือลากไฟล์มาวางที่นี่เพื่อเพิ่มไฟล์แนบ"}</strong>
                      <small>รองรับรูปภาพ (JPG, PNG, WEBP) ขนาดไม่เกิน 10 MB</small>
                    </button>
                  )}
                </div>
              </div>

              <div className="form-grid form-grid-recorder">
                <Field
                  label="ผู้บันทึก"
                  htmlFor="output-recorder"
                  required
                  hint={errors.recorder || "ชื่อนี้จะติดไปกับใบงาน"}
                >
                  <div className="recorder-input">
                    <i className="fa-solid fa-user-pen" aria-hidden="true" />
                    <input
                      id="output-recorder"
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
                <Field label="รหัสงาน (สร้างอัตโนมัติ)" htmlFor="output-code" hint={errors.code}>
                  <div className="code-input-row">
                    <input
                      id="output-code"
                      className={cx("input code-input", errors.code && "is-invalid")}
                      value={assemblyCode}
                      onChange={(event) => setCustom(event.target.value)}
                      placeholder="DD HOSE F1 F2 ANGLE"
                    />
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => setCustomCode(null)}
                      title="สร้างรหัสจากรายการที่เลือก"
                      aria-label="สร้างรหัสงานใหม่"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" />
                    </button>
                  </div>
                  {errors.code ? <span className="field-error">{errors.code}</span> : null}
                </Field>
              </div>
            </section>

            <section className="form-section impact-section">
              <div className="form-section-head">
                <h3>ผลกระทบต่อสต็อก</h3>
                <span>ตรวจยอดก่อน−หลังบันทึก — ระบบจะตัดทั้งใบงานพร้อมกัน</span>
              </div>
              {impacts.length > 0 ? (
                <div className="impact-table-wrap">
                  <table className="impact-table">
                    <thead>
                      <tr>
                        <th>รายการ</th>
                        <th className="num">ตัดออก</th>
                        <th className="num">คงเหลือตอนนี้</th>
                        <th className="num">หลังบันทึก</th>
                        <th>สถานะ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {impacts.map((impact) => (
                        <tr key={impact.key} className={cx(!impact.enough && "is-short")}>
                          <td>
                            <span className="impact-part">
                              <span className="code-chip">{impact.item.short}</span>
                              <span>
                                <strong>{impact.label}</strong>
                                <small>{impact.item.name}</small>
                              </span>
                            </span>
                          </td>
                          <td className="num">
                            −{formatNumber(impact.qty)} <em>{impact.unit}</em>
                          </td>
                          <td className="num">{formatNumber(impact.item.balance)}</td>
                          <td className={cx("num", !impact.enough ? "text-red" : "text-teal")}>
                            {formatNumber(impact.after)}
                          </td>
                          <td>
                            {impact.enough ? (
                              <StatusBadge status={impact.status} compact />
                            ) : (
                              <span className="badge badge-out">ไม่พอ</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="field-placeholder">
                  <i className="fa-solid fa-arrow-up" aria-hidden="true" />
                  เลือก Hose หรือ Fitting ก่อน ระบบจะแสดงผลกระทบต่อสต็อกที่นี่
                </div>
              )}
              {hasShortage ? (
                <p className="impact-warning">
                  <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
                  มีรายการที่ตัดแล้วติดลบ — ตรวจรับของเข้าหรือปรับยอดด้วยการนับสต็อกก่อน
                  <button type="button" onClick={() => onNavigate("printcheck")}>
                    ไปนับสต็อก
                  </button>
                </p>
              ) : null}
            </section>
          </div>

          {lastSaved && lastImpact.length > 0 ? (
            <MovementReceipt
              title="บันทึกงานประกอบแล้ว"
              reference={lastSaved.code}
              timestamp={thaiDateTime(lastSaved.createdAt || lastSaved.date)}
              recorder={lastSaved.recorder}
              tone="out"
              lines={lastImpact.map((impact) => ({
                ...impact,
                direction: "out" as const,
              }))}
              actions={
                <>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setLastSaved(null);
                      setLastImpact([]);
                    }}
                  >
                    ปิดใบงาน
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onPrintTicket(lastSaved)}
                  >
                    <i className="fa-solid fa-print" aria-hidden="true" /> พิมพ์ใบงาน
                  </button>
                </>
              }
            />
          ) : null}

          <div className="form-save-bar">
            <div className="save-total">
              {hose ? (
                <>
                  <span>ตัดสต็อกรวม {formatNumber(totalPieces)} รายการ</span>
                  <strong>{assemblyCode || "รอสร้างรหัสงาน"}</strong>
                  <small>
                    Hose {formatNumber(numeric(hoseQty))} {hose.unit} ·{" "}
                    {fitting1 ? `${fitting1.short} ×${formatNumber(numeric(fitting1Qty))}` : "ไม่มี Fitting 1"}
                    {fitting2 ? ` · ${fitting2.short} ×${formatNumber(numeric(fitting2Qty))}` : ""}
                  </small>
                </>
              ) : (
                <>
                  <span>ใบใหม่</span>
                  <strong>ยังไม่ได้เลือกอะไหล่</strong>
                  <small>เลือก Hose ก่อน ระบบจะสร้างรหัสงานและตัดสต็อกให้</small>
                </>
              )}
            </div>
            <div className="save-actions">
              <button type="button" className="btn btn-ghost" onClick={resetForm}>
                ล้างฟอร์ม
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                {saving ? (
                  <>
                    <i className="fa-solid fa-circle-notch is-spinning" aria-hidden="true" /> กำลังบันทึก…
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" aria-hidden="true" /> บันทึกงานและตัดสต็อก
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        <aside className="output-side">
          <div className="ticket-preview" aria-label="ตัวอย่างใบงาน">
            <div className="ticket-top">
              <span>BEML · HOSE ASSEMBLY</span>
              <span>{date ? thaiDate(date) : "—"}</span>
            </div>
            <div className="ticket-serial">
              <span className="ticket-serial-label">รหัสงาน</span>
              <strong>{assemblyCode || "—"}</strong>
              <span className="ticket-hole" aria-hidden="true" />
            </div>
            <div className="ticket-perf" aria-hidden="true" />
            <div className="ticket-body">
              <div className="ticket-part">
                <span className="ticket-part-label">Hose</span>
                <strong>{hose ? `${hose.short} · ${hose.name}` : "ยังไม่เลือก"}</strong>
                <span>
                  {hose ? `${formatNumber(numeric(hoseQty))} ${hose.unit}` : "—"} · {angle}°
                </span>
              </div>
              <div className="ticket-part">
                <span className="ticket-part-label">Fitting 1</span>
                <strong>{fitting1 ? `${fitting1.short} · ${fitting1.name}` : "ไม่ใช้"}</strong>
                <span>{fitting1 ? `${formatNumber(numeric(fitting1Qty))} ${fitting1.unit}` : "—"}</span>
              </div>
              <div className="ticket-part">
                <span className="ticket-part-label">Fitting 2</span>
                <strong>{fitting2 ? `${fitting2.short} · ${fitting2.name}` : "ไม่ใช้"}</strong>
                <span>{fitting2 ? `${formatNumber(numeric(fitting2Qty))} ${fitting2.unit}` : "—"}</span>
              </div>
              <div className="ticket-part">
                <span className="ticket-part-label">Sleeve</span>
                <strong>{sleeve ? `${sleeve.short} · ${sleeve.name}` : "ไม่ใช้"}</strong>
                <span>{sleeve ? `${formatNumber(numeric(sleeveQty))} ${sleeve.unit}` : "—"}</span>
              </div>
            </div>
            <div className="ticket-perf" aria-hidden="true" />
            <div className="ticket-meta">
              <div>
                <span>แผนก</span>
                <strong>{department || "—"}</strong>
              </div>
              <div>
                <span>W/O</span>
                <strong>{workOrder || "—"}</strong>
              </div>
              <div>
                <span>เบิกใช้งาน</span>
                <strong>{purpose || "—"}</strong>
              </div>
              <div>
                <span>ผู้บันทึก</span>
                <strong>{recorder || "—"}</strong>
              </div>
            </div>
            <div className="ticket-foot">
              <span>
                {hasShortage ? (
                  <span className="ticket-alert">
                    <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> สต็อกไม่พอ
                  </span>
                ) : !hose ? (
                  <span className="ticket-muted">
                    <i className="fa-regular fa-circle" aria-hidden="true" /> รอเลือกอะไหล่
                  </span>
                ) : (
                  <span className="ticket-ready">
                    <i className="fa-solid fa-circle-check" aria-hidden="true" /> พร้อมบันทึก
                  </span>
                )}
              </span>
              <span className="ticket-value">฿{formatMoney(totalValue)}</span>
            </div>
          </div>

          <div className="side-note">
            <h3>ก่อนกดบันทึก</h3>
            <ul>
              <li>ตรวจรหัสงานและองศาให้ตรงกับใบสั่งงาน</li>
              <li>ยอด “หลังบันทึก” ต้องไม่ติดลบ</li>
              <li>ถ้ายอดในระบบไม่ตรง ให้ไปนับสต็อกก่อน</li>
            </ul>
          </div>
        </aside>
      </div>

      <section className="surface history-panel output-history">
        <PanelHead
          title="งานประกอบล่าสุด"
          subtitle="ประวัติจากแท็บ Output — ตรวจย้อนหลังหรือพิมพ์ใบงานซ้ำ"
          actions={<span className="panel-count">{formatNumber(data.outputs.length)} ใบ</span>}
        />
        <div className="history-toolbar">
          <SearchField
            value={historySearch}
            onChange={setHistorySearch}
            placeholder="ค้นหารหัสงาน, Hose, Fitting, W/O, แผนก, ผู้บันทึก…"
            label="ค้นหางานประกอบ"
          />
        </div>
        <div className="table-scroll output-history-table-wrap">
          <table className="data-table output-table">
            <thead>
              <tr>
                <th>วันที่</th>
                <th>รหัสงาน</th>
                <th>Hose</th>
                <th>Fitting 1</th>
                <th>Fitting 2</th>
                <th>Sleeve</th>
                <th>องศา</th>
                <th>แผนก / W/O</th>
                <th>ผู้บันทึก</th>
                <th>รูป</th>
                <th className="num">พิมพ์</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map((record) => (
                <tr key={record.id}>
                  <td className="nowrap table-date">{thaiDate(record.date)}</td>
                  <td>
                    <code className="table-code">{record.code}</code>
                  </td>
                  <td>
                    <span className="table-main table-part-code">{record.hoseCode}</span>
                    <span className="table-sub">
                      {formatNumber(record.hoseQty)} {record.hoseUnit}
                    </span>
                  </td>
                  <td>
                    <span className="table-main table-part-code">{record.fitting1Code || "—"}</span>
                    {record.fitting1Qty ? (
                      <span className="table-sub">×{formatNumber(record.fitting1Qty)}</span>
                    ) : null}
                  </td>
                  <td>
                    <span className="table-main table-part-code">{record.fitting2Code || "—"}</span>
                    {record.fitting2Qty ? (
                      <span className="table-sub">×{formatNumber(record.fitting2Qty)}</span>
                    ) : null}
                  </td>
                  <td>
                    <span className="table-main table-part-code">{record.sleeveCode || "—"}</span>
                    {record.sleeveQty ? (
                      <span className="table-sub">×{formatNumber(record.sleeveQty)}</span>
                    ) : null}
                  </td>
                  <td>{record.angle}°</td>
                  <td>
                    <span className="table-main">{record.department || "—"}</span>
                    <span className="table-sub">{record.workOrder || "ไม่ระบุ W/O"}</span>
                  </td>
                  <td>{record.recorder || "—"}</td>
                  <td>
                    <OutputThumb record={record} />
                  </td>
                  <td className="num">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onPrintTicket(record)}
                      aria-label={`พิมพ์ใบงาน ${record.code}`}
                      title="พิมพ์ใบงาน"
                    >
                      <i className="fa-solid fa-print" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="output-history-list" role="list">
          {filteredHistory.map((record) => (
            <article className="output-history-row" role="listitem" key={record.id}>
              <div className="output-history-main">
                <div className="output-history-head">
                  <code>{record.code}</code>
                  <span>{thaiDate(record.date)}</span>
                </div>
                <p className="output-history-parts">
                  <span>
                    Hose <strong>{record.hoseCode}</strong> ×{formatNumber(record.hoseQty)} {record.hoseUnit}
                  </span>
                  {record.fitting1Code ? (
                    <span>
                      F1 <strong>{record.fitting1Code}</strong> ×{formatNumber(record.fitting1Qty)}
                    </span>
                  ) : null}
                  {record.fitting2Code ? (
                    <span>
                      F2 <strong>{record.fitting2Code}</strong> ×{formatNumber(record.fitting2Qty)}
                    </span>
                  ) : null}
                  {record.sleeveCode ? (
                    <span>
                      Sleeve <strong>{record.sleeveCode}</strong> ×{formatNumber(record.sleeveQty)}
                    </span>
                  ) : null}
                  <span>{record.angle}°</span>
                </p>
                <p className="output-history-meta">
                  {record.department || "—"} · {record.workOrder || "ไม่ระบุ W/O"} · {record.recorder || "—"}
                </p>
              </div>
              <div className="output-history-side">
                <OutputThumb record={record} />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => onPrintTicket(record)}
                  aria-label={`พิมพ์ใบงาน ${record.code}`}
                  title="พิมพ์ใบงาน"
                >
                  <i className="fa-solid fa-print" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>

        {filteredHistory.length === 0 ? (
          <EmptyState
            compact
            icon="fa-screwdriver-wrench"
            title={historySearch ? "ไม่พบงานที่ค้นหา" : "ยังไม่มีงานประกอบ"}
            description={
              historySearch
                ? "ลองค้นด้วยรหัสงานหรือ W/O ที่สั้นลง"
                : "บันทึกงานแรกแล้วใบงานจะแสดงที่นี่"
            }
          />
        ) : null}
      </section>
    </div>
  );
}

function OutputThumb({ record }: { record: OutputRecord }) {
  const [failed, setFailed] = useState(false);

  if (!record.photoUrl || failed) {
    return (
      <span className="output-thumb output-thumb-empty" aria-label="ไม่มีรูปงาน">
        <i className="fa-solid fa-image" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className="output-thumb">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={record.photoUrl}
        alt={`รูปงาน ${record.code}`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
