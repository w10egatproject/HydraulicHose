"use client";

import { useMemo, useRef, useState } from "react";
import type { CountLine, PrintCheckSession } from "../_lib/types";
import {
  cx,
  formatNumber,
  thaiDate,
  thaiDateTime,
  todayInputValue,
} from "../_lib/format";
import { EmptyState, Field, PageHead, PanelHead, SearchField, SystemTag } from "./ui";
import type { SharedViewProps } from "./view-types";

interface DraftLine {
  code: string;
  name: string;
  system: string;
  bookBalance: number;
  counted: string;
  note: string;
}

function diffClass(diff: number | null): string {
  if (diff === null || Number.isNaN(diff)) return "diff-empty";
  if (diff < 0) return "diff-short";
  if (diff > 0) return "diff-over";
  return "diff-match";
}

function diffLabel(diff: number | null): string {
  if (diff === null || Number.isNaN(diff)) return "ยังไม่นับ";
  if (diff < 0) return `ขาด ${formatNumber(Math.abs(diff))}`;
  if (diff > 0) return `เกิน +${formatNumber(diff)}`;
  return "ตรง";
}

export function PrintCheckView({
  data,
  recorder,
  setRecorder,
  submitMovement,
  onPrintSession,
  onToast,
}: SharedViewProps) {
  const [scope, setScope] = useState("ALL");
  const [sessionNote, setSessionNote] = useState("");
  const [adjust, setAdjust] = useState(false);
  const [draft, setDraft] = useState<DraftLine[] | null>(null);
  const [draftSearch, setDraftSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedSession, setSavedSession] = useState<PrintCheckSession | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const startRef = useRef<HTMLElement | null>(null);

  const inventory = data.inventory;
  const systems = useMemo(() => {
    const unique = new Map<string, number>();
    inventory.forEach((item) => unique.set(item.system, (unique.get(item.system) ?? 0) + 1));
    return [...unique.entries()].sort((a, b) => b[1] - a[1]);
  }, [inventory]);

  const lastSession = data.counts[0] ?? null;
  const selectedSession = useMemo(
    () => data.counts.find((session) => session.id === selectedSessionId) ?? null,
    [data.counts, selectedSessionId],
  );
  const lastDiffLines = useMemo(
    () =>
      lastSession
        ? lastSession.lines
            .filter((line) => (line.difference ?? 0) !== 0)
            .sort(
              (a, b) =>
                Math.abs(b.difference ?? 0) - Math.abs(a.difference ?? 0),
            )
            .slice(0, 3)
        : [],
    [lastSession],
  );

  const startDraft = () => {
    const inScope = inventory.filter((item) => scope === "ALL" || item.system === scope);
    if (inScope.length === 0) {
      onToast("ไม่พบรายการในขอบเขตที่เลือก", "error");
      return;
    }
    setDraft(
      inScope.map((item) => ({
        code: item.code,
        name: item.name,
        system: item.system,
        bookBalance: item.balance,
        counted: "",
        note: "",
      })),
    );
    setDraftSearch("");
    setSavedSession(null);
    setSubmitError(null);
    setAdjust(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateLine = (code: string, patch: Partial<DraftLine>) => {
    setDraft((current) =>
      current ? current.map((line) => (line.code === code ? { ...line, ...patch } : line)) : current,
    );
  };

  const setAllToBook = () => {
    setDraft((current) =>
      current ? current.map((line) => ({ ...line, counted: String(line.bookBalance) })) : current,
    );
  };

  const filteredDraft = useMemo(() => {
    if (!draft) return [];
    const term = draftSearch.trim().toLowerCase();
    if (!term) return draft;
    return draft.filter(
      (line) =>
        line.code.toLowerCase().includes(term) ||
        line.name.toLowerCase().includes(term) ||
        line.system.toLowerCase().includes(term),
    );
  }, [draft, draftSearch]);

  const countedLines = useMemo(
    () => (draft ? draft.filter((line) => line.counted.trim() !== "") : []),
    [draft],
  );
  const differences = useMemo(
    () =>
      countedLines
        .map((line) => ({
          line,
          diff: (parseFloat(line.counted) || 0) - line.bookBalance,
        }))
        .filter((entry) => entry.diff !== 0),
    [countedLines],
  );
  const shortageCount = differences.filter((entry) => entry.diff < 0).length;
  const surplusCount = differences.filter((entry) => entry.diff > 0).length;

  const submitCount = async () => {
    if (!draft) return;
    setSubmitError(null);
    if (!recorder.trim()) {
      setSubmitError("ระบุชื่อผู้บันทึกก่อนบันทึกผลนับ");
      return;
    }
    if (countedLines.length === 0) {
      setSubmitError("กรอกจำนวนนับจริงอย่างน้อย 1 รายการ");
      return;
    }
    const lines = countedLines.map((line) => ({
      code: line.code,
      counted: parseFloat(line.counted) || 0,
      note: line.note.trim(),
    }));
    setSaving(true);
    try {
      const response = await submitMovement({
        type: "count",
        date: todayInputValue(),
        recorder: recorder.trim(),
        scope: scope === "ALL" ? "ทั้งหมด" : scope,
        adjust,
        note: sessionNote.trim(),
        lines,
      });
      const session = response.result?.count as PrintCheckSession | undefined;
      if (session) {
        setSavedSession(session);
        setSelectedSessionId(session.id);
      }
      setDraft(null);
      setSessionNote("");
      setAdjust(false);
      window.requestAnimationFrame(() => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "บันทึกผลนับไม่สำเร็จ";
      setSubmitError(message);
      onToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const openSession = (session: PrintCheckSession) => {
    setSelectedSessionId((current) => (current === session.id ? null : session.id));
  };

  const scopeLabel = scope === "ALL" ? "ทั้งคลัง" : scope;
  const progress = draft ? draft.length : 0;
  const countedPct = progress ? Math.round((countedLines.length / progress) * 100) : 0;

  return (
    <div className="view-stack">
      <PageHead
        title="นับสต็อก / ตรวจพิมพ์"
        description="นับของจริงเทียบยอดในระบบ บันทึกผลต่าง และพิมพ์ใบนับ"
        meta={
          <>
            <span className="head-fact">
              <i className="fa-solid fa-clipboard-check" aria-hidden="true" />
              {formatNumber(data.counts.length)} รอบนับในระบบ
            </span>
            <span className="head-fact">
              <i className="fa-solid fa-boxes-stacked" aria-hidden="true" />
              {formatNumber(inventory.length)} รายการให้ตรวจ
            </span>
            {lastSession ? (
              <span className={cx("head-fact", lastSession.differenceCount > 0 && "head-fact-warn")}>
                <i className="fa-solid fa-clock-rotate-left" aria-hidden="true" />
                ล่าสุด {thaiDate(lastSession.date)} · ต่าง {formatNumber(lastSession.differenceCount)}
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            {data.counts[0] ? (
              <button type="button" className="btn btn-ghost" onClick={() => onPrintSession(data.counts[0])}>
                <i className="fa-solid fa-print" aria-hidden="true" /> พิมพ์รอบล่าสุด
              </button>
            ) : null}
            {!draft ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => startRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
              >
                <i className="fa-solid fa-clipboard-list" aria-hidden="true" /> เริ่มรอบนับใหม่
              </button>
            ) : (
              <span className="stamp stamp-amber">กำลังนับ {formatNumber(countedLines.length)}/{formatNumber(draft.length)}</span>
            )}
          </>
        }
      />

      {savedSession ? (
        <section className="movement-receipt receipt-count" role="status" aria-label="บันทึกผลนับแล้ว">
          <div className="receipt-head">
            <div className="receipt-title">
              <h3>บันทึกผลนับแล้ว</h3>
              <p className="receipt-meta">
                <code>CNT-{savedSession.id.replace(/-/g, "").slice(0, 6).toUpperCase()}</code>
                <span aria-hidden="true">·</span>
                {savedSession.scope}
                <span aria-hidden="true">·</span>
                {thaiDateTime(savedSession.createdAt || savedSession.date)}
                <span aria-hidden="true">·</span>
                {savedSession.recorder}
              </p>
            </div>
            <span className="receipt-stamp" aria-hidden="true">
              <i className="fa-solid fa-check" />
              <span>บันทึกแล้ว</span>
            </span>
          </div>

          <div className="receipt-count-grid">
            <span>
              <strong>{formatNumber(savedSession.countedCount)}</strong>
              <small>รายการที่นับ</small>
            </span>
            <span>
              <strong className={cx(savedSession.differenceCount > 0 && "text-amber")}>
                {formatNumber(savedSession.differenceCount)}
              </strong>
              <small>ผลต่าง</small>
            </span>
            <span>
              <strong>
                {formatNumber(savedSession.shortageCount)} / {formatNumber(savedSession.surplusCount)}
              </strong>
              <small>ขาด / เกิน</small>
            </span>
          </div>

          <p className={cx("receipt-count-note", savedSession.adjust ? "is-adjusted" : "is-book")}>
            <i
              className={cx("fa-solid", savedSession.adjust ? "fa-circle-check" : "fa-circle-info")}
              aria-hidden="true"
            />
            {savedSession.adjust
              ? "ปรับยอดคงเหลือตามผลนับแล้ว"
              : "เก็บผลนับไว้แล้ว · ยังไม่ปรับยอดคงเหลือ"}
          </p>

          <div className="receipt-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSavedSession(null)}>
              ปิดใบรับ
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPrintSession(savedSession)}>
              <i className="fa-solid fa-print" aria-hidden="true" /> พิมพ์ใบนับ
            </button>
          </div>
        </section>
      ) : null}

      {draft ? (
        <section className="surface count-draft" aria-labelledby="draft-title">
          <div className="draft-head">
            <div>
              <h2 id="draft-title">รอบนับ · {scopeLabel}</h2>
              <p>
                ยอดคงเหลือ ณ เริ่มนับ · {countedLines.length} จาก {draft.length} รายการถูกนับแล้ว
              </p>
            </div>
            <div className="draft-progress">
              <div className="draft-progress-head">
                <span>ความคืบหน้า</span>
                <strong>{countedPct}%</strong>
              </div>
              <div
                className="draft-progress-bar"
                role="progressbar"
                aria-valuenow={countedPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="ความคืบหน้าการนับ"
              >
                <span style={{ width: `${countedPct}%` }} />
              </div>
              <span className="draft-diff-line">
                ต่าง {differences.length} · ขาด {shortageCount} · เกิน {surplusCount}
              </span>
            </div>
          </div>

          <div className="draft-toolbar">
            <SearchField
              value={draftSearch}
              onChange={setDraftSearch}
              placeholder="ค้นหารหัส / ชื่อในรอบนับ…"
              label="ค้นหาในรอบนับ"
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={setAllToBook}>
              <i className="fa-solid fa-equals" aria-hidden="true" /> ใช้ยอดคงเหลือทั้งหมด
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm("ยกเลิกรอบนับนี้? ตัวเลขที่นับไว้จะหายไป")) {
                  setDraft(null);
                  setSubmitError(null);
                }
              }}
            >
              ยกเลิกรอบนับ
            </button>
          </div>

          {submitError ? (
            <div className="inline-error" style={{ margin: "0 18px 12px" }} role="alert">
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {submitError}
            </div>
          ) : null}

          <div className="table-scroll count-table-wrap">
            <table className="data-table count-table">
              <thead>
                <tr>
                  <th>รหัส</th>
                  <th>รายการ</th>
                  <th>หมวด</th>
                  <th className="num">คงเหลือในระบบ</th>
                  <th className="num">นับจริง</th>
                  <th>ผลต่าง</th>
                  <th>หมายเหตุ</th>
                </tr>
              </thead>
              <tbody>
                {filteredDraft.map((line) => {
                  const counted = line.counted.trim() === "" ? null : parseFloat(line.counted) || 0;
                  const diff = counted === null ? null : counted - line.bookBalance;
                  return (
                    <tr
                      key={line.code}
                      className={cx(diffClass(diff) === "diff-short" && "is-short", diffClass(diff) === "diff-over" && "is-over")}
                    >
                      <td>
                        <code className="table-code">{line.code}</code>
                      </td>
                      <td>{line.name}</td>
                      <td>
                        <SystemTag system={line.system} />
                      </td>
                      <td className="num">
                        <strong>{formatNumber(line.bookBalance)}</strong>
                      </td>
                      <td className="num count-input-cell">
                        <input
                          className="input count-input"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={line.counted}
                          onChange={(event) => updateLine(line.code, { counted: event.target.value })}
                          placeholder="—"
                          aria-label={`จำนวนนับจริง ${line.code}`}
                        />
                      </td>
                      <td>
                        <span className={cx("diff-badge", diffClass(diff))}>{diffLabel(diff)}</span>
                      </td>
                      <td>
                        <input
                          className="input count-note-input"
                          value={line.note}
                          onChange={(event) => updateLine(line.code, { note: event.target.value })}
                          placeholder="หมายเหตุ (ถ้ามี)"
                          aria-label={`หมายเหตุ ${line.code}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredDraft.length === 0 ? (
              <EmptyState
                compact
                icon="fa-magnifying-glass"
                title="ไม่พบรายการในคำค้นหา"
                description="ล้างช่องค้นหาเพื่อกลับไปยังรายการที่นับทั้งหมด"
              />
            ) : null}
          </div>

          <div className="count-savebar">
            <div className="count-save-summary">
              <span>
                นับแล้ว <strong>{formatNumber(countedLines.length)}</strong> / {formatNumber(draft.length)}
              </span>
              <span className={cx(differences.length > 0 && "text-amber")}>
                ต่าง <strong>{formatNumber(differences.length)}</strong> · ขาด {formatNumber(shortageCount)} · เกิน{" "}
                {formatNumber(surplusCount)}
              </span>
            </div>
            <div className="count-save-controls">
              <Field label="ผู้บันทึก" htmlFor="count-recorder" required>
                <div className="recorder-input recorder-input-compact">
                  <i className="fa-solid fa-user-pen" aria-hidden="true" />
                  <input
                    id="count-recorder"
                    className="input"
                    value={recorder}
                    onChange={(event) => setRecorder(event.target.value)}
                    placeholder="ชื่อผู้บันทึก"
                    autoComplete="name"
                  />
                </div>
              </Field>
              <Field label="หมายเหตุรอบ" htmlFor="count-session-note" className="count-session-note-field">
                <input
                  id="count-session-note"
                  className="input"
                  value={sessionNote}
                  onChange={(event) => setSessionNote(event.target.value)}
                  placeholder="เช่น นับประจำสัปดาห์"
                />
              </Field>
              <label className={cx("adjust-toggle", adjust && "is-checked")}>
                <input
                  type="checkbox"
                  checked={adjust}
                  onChange={(event) => setAdjust(event.target.checked)}
                />
                <span className="adjust-switch" aria-hidden="true">
                  <span />
                </span>
                <span>
                  ปรับยอดคงเหลือตามผลนับ
                  <small>เปิดเฉพาะเมื่อตรวจสอบผลต่างครบแล้ว</small>
                </span>
              </label>
              <button type="button" className="btn btn-primary btn-lg" onClick={submitCount} disabled={saving}>
                {saving ? (
                  <>
                    <i className="fa-solid fa-circle-notch is-spinning" aria-hidden="true" /> กำลังบันทึก…
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" aria-hidden="true" /> บันทึกผลนับ
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="printcheck-grid">
            <section className="surface count-start" ref={startRef}>
              <div className="form-sheet-head">
                <div>
                  <h2>เริ่มรอบนับใหม่</h2>
                  <p>เลือกขอบเขต แล้วกรอกจำนวนนับจริงทีละรายการ</p>
                </div>
                <span className="stamp stamp-teal">ตรวจคลัง</span>
              </div>
              <div className="count-start-body">
                <Field label="ขอบเขตการนับ" htmlFor="count-scope" hint="เลือกทั้งคลังหรือเฉพาะหมวด">
                  <div className="select-wrap">
                    <select
                      id="count-scope"
                      className="select"
                      value={scope}
                      onChange={(event) => setScope(event.target.value)}
                    >
                      <option value="ALL">ทั้งคลัง ({inventory.length} รายการ)</option>
                      {systems.map(([system, count]) => (
                        <option key={system} value={system}>
                          {system} ({count})
                        </option>
                      ))}
                    </select>
                    <i className="fa-solid fa-chevron-down" aria-hidden="true" />
                  </div>
                </Field>
                <Field label="ผู้บันทึก" htmlFor="count-start-recorder" required>
                  <div className="recorder-input">
                    <i className="fa-solid fa-user-pen" aria-hidden="true" />
                    <input
                      id="count-start-recorder"
                      className="input"
                      value={recorder}
                      onChange={(event) => setRecorder(event.target.value)}
                      placeholder="ชื่อผู้บันทึก"
                      autoComplete="name"
                    />
                  </div>
                </Field>
                <Field label="หมายเหตุรอบ" htmlFor="count-start-note">
                  <input
                    id="count-start-note"
                    className="input"
                    value={sessionNote}
                    onChange={(event) => setSessionNote(event.target.value)}
                    placeholder="เช่น นับประจำเดือน พ.ย."
                  />
                </Field>
                <label className={cx("adjust-toggle", adjust && "is-checked")}>
                  <input
                    type="checkbox"
                    checked={adjust}
                    onChange={(event) => setAdjust(event.target.checked)}
                  />
                  <span className="adjust-switch" aria-hidden="true">
                    <span />
                  </span>
                  <span>
                    ปรับยอดคงเหลือตามผลนับ
                    <small>ปิดไว้ก่อนได้ — ระบบจะเก็บผลต่างโดยไม่แก้ยอด</small>
                  </span>
                </label>
                <button type="button" className="btn btn-primary btn-lg count-start-button" onClick={startDraft}>
                  <i className="fa-solid fa-clipboard-list" aria-hidden="true" />
                  {scope === "ALL" ? "เริ่มนับทั้งคลัง" : `เริ่มนับเฉพาะ ${scope}`}
                </button>
                {inventory.length === 0 ? (
                  <p className="count-start-warning">
                    ยังไม่มีรายการในคลัง — ตรวจการเชื่อมต่อชีตก่อนเริ่มนับ
                  </p>
                ) : null}
              </div>
            </section>

            <aside className="count-last">
              <div className="count-last-head">
                <h2>{lastSession ? "รอบนับล่าสุด" : "รอบนับแรก"}</h2>
                {!lastSession ? <span className="stamp stamp-ink">ยังไม่เปิดรอบ</span> : null}
              </div>
              {lastSession ? (
                <>
                  <div className="count-last-date">
                    <strong>{thaiDate(lastSession.date)}</strong>
                    <span>{lastSession.recorder} · {lastSession.scope}</span>
                  </div>
                  <div className="count-last-metrics">
                    <span>
                      <small>นับแล้ว</small>
                      <strong>{formatNumber(lastSession.countedCount)}</strong>
                    </span>
                    <span>
                      <small>ผลต่าง</small>
                      <strong className={cx(lastSession.differenceCount > 0 && "text-amber")}>
                        {formatNumber(lastSession.differenceCount)}
                      </strong>
                    </span>
                    <span>
                      <small>ขาด / เกิน</small>
                      <strong>
                        {formatNumber(lastSession.shortageCount)} / {formatNumber(lastSession.surplusCount)}
                      </strong>
                    </span>
                  </div>
                  <p className={cx("count-last-adjust", lastSession.adjust ? "is-adjusted" : "not-adjusted")}>
                    <i className={cx("fa-solid", lastSession.adjust ? "fa-circle-check" : "fa-circle-info")} aria-hidden="true" />
                    {lastSession.adjust ? "ปรับยอดคงเหลือตามผลนับแล้ว" : "เก็บผลนับโดยยังไม่ปรับยอดคงเหลือ"}
                  </p>

                  <div className="count-last-diffs">
                    <div className="count-last-diffs-head">
                      <span>รายการที่ต่าง</span>
                      <span>{formatNumber(lastSession.differenceCount)} รายการ</span>
                    </div>
                    {lastDiffLines.length > 0 ? (
                      <ul>
                        {lastDiffLines.map((line) => (
                          <li key={line.code}>
                            <code>{line.code}</code>
                            <span>{line.name}</span>
                            <strong
                              className={cx(
                                "count-last-diff-value",
                                (line.difference ?? 0) < 0 ? "is-short" : "is-over",
                              )}
                            >
                              {diffLabel(line.difference)}
                            </strong>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="count-last-match">
                        <i className="fa-solid fa-circle-check" aria-hidden="true" />
                        ทุกรายการตรงกับยอดในระบบ
                      </p>
                    )}
                    {lastSession.differenceCount > lastDiffLines.length ? (
                      <span className="count-last-more">
                        อีก {formatNumber(lastSession.differenceCount - lastDiffLines.length)} รายการ
                      </span>
                    ) : null}
                  </div>

                  <div className="count-last-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPrintSession(lastSession)}>
                      <i className="fa-solid fa-print" aria-hidden="true" /> พิมพ์รอบล่าสุด
                    </button>
                    <button type="button" className="text-button" onClick={() => openSession(lastSession)}>
                      ดูรายละเอียด
                    </button>
                  </div>
                </>
              ) : (
                <div className="count-first">
                  <p className="count-first-lead">
                    เริ่มจากของจริงที่ชั้นวาง — ระบบจะเทียบยอดคงเหลือให้ทีละรายการก่อนให้คุณตัดสินใจปรับยอด
                  </p>
                  <ol className="count-first-steps">
                    <li>
                      <span aria-hidden="true">1</span>
                      <div>
                        <strong>เลือกขอบเขต</strong>
                        <small>ทั้งคลัง หรือเฉพาะหมวดที่ต้องนับ</small>
                      </div>
                    </li>
                    <li>
                      <span aria-hidden="true">2</span>
                      <div>
                        <strong>นับของจริง</strong>
                        <small>กรอกเฉพาะรายการที่นับ รายการที่เหลือเว้นได้</small>
                      </div>
                    </li>
                    <li>
                      <span aria-hidden="true">3</span>
                      <div>
                        <strong>ตรวจผลต่างก่อนยืนยัน</strong>
                        <small>ขาดหรือเกินมีป้ายกำกับชัดเจนก่อนปรับยอด</small>
                      </div>
                    </li>
                  </ol>
                  <p className="count-first-foot">
                    <i className="fa-solid fa-shield-halved" aria-hidden="true" />
                    ยังไม่มีการปรับยอดใด ๆ จนกว่าคุณจะเปิดสวิตช์และยืนยัน
                  </p>
                </div>
              )}
            </aside>
          </div>

          {selectedSession ? (
            <section className="surface count-detail" aria-labelledby="count-detail-title">
              <PanelHead
                title={`รายละเอียดรอบนับ · ${thaiDate(selectedSession.date)}`}
                subtitle={`${selectedSession.recorder} · ${selectedSession.scope} · ${
                  selectedSession.adjust ? "ปรับยอดแล้ว" : "ยังไม่ปรับยอด"
                }`}
                actions={
                  <div className="count-detail-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPrintSession(selectedSession)}>
                      <i className="fa-solid fa-print" aria-hidden="true" /> พิมพ์
                    </button>
                    <button type="button" className="icon-button" onClick={() => setSelectedSessionId(null)} aria-label="ปิดรายละเอียด">
                      <i className="fa-solid fa-xmark" aria-hidden="true" />
                    </button>
                  </div>
                }
              />
              <div className="table-scroll count-detail-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>รหัส</th>
                      <th>รายการ</th>
                      <th className="num">คงเหลือในระบบ</th>
                      <th className="num">นับจริง</th>
                      <th>ผลต่าง</th>
                      <th>หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSession.lines.map((line: CountLine) => (
                      <tr key={line.code} className={cx((line.difference ?? 0) < 0 && "is-short", (line.difference ?? 0) > 0 && "is-over")}>
                        <td><code className="table-code">{line.code}</code></td>
                        <td>{line.name}</td>
                        <td className="num">{formatNumber(line.bookBalance)}</td>
                        <td className="num">{line.counted === null ? "—" : formatNumber(line.counted)}</td>
                        <td><span className={cx("diff-badge", diffClass(line.difference))}>{diffLabel(line.difference)}</span></td>
                        <td>{line.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {selectedSession.note ? <p className="count-session-note">หมายเหตุรอบ: {selectedSession.note}</p> : null}
            </section>
          ) : null}

          {data.counts.length > 0 ? (
            <section className="surface count-history">
              <PanelHead
                title="ประวัติการนับสต็อก"
                subtitle="ทุกรอบถูกเก็บไว้พร้อมผู้บันทึก ผลต่าง และสถานะการปรับยอด"
                actions={<span className="panel-count">{formatNumber(data.counts.length)} รอบ</span>}
              />
              <div className="count-session-list">
                {data.counts.map((session) => (
                  <div
                    key={session.id}
                    className={cx("count-session-row", selectedSessionId === session.id && "is-open")}
                  >
                    <button type="button" className="count-session-main" onClick={() => openSession(session)}>
                      <span className="count-session-icon">
                        <i className="fa-solid fa-clipboard-check" aria-hidden="true" />
                      </span>
                      <span className="count-session-info">
                        <strong>{thaiDate(session.date)}</strong>
                        <small>
                          {session.recorder} · {session.scope} · {formatNumber(session.countedCount)} รายการ
                        </small>
                      </span>
                      <span className="count-session-diffs">
                        <span className={cx(session.differenceCount > 0 ? "text-amber" : "text-teal")}>
                          ต่าง {formatNumber(session.differenceCount)}
                        </span>
                        <small>
                          ขาด {formatNumber(session.shortageCount)} · เกิน {formatNumber(session.surplusCount)}
                        </small>
                      </span>
                      <span className={cx("badge", session.adjust ? "badge-normal" : "badge-neutral")}>
                        {session.adjust ? "ปรับยอดแล้ว" : "ไม่ปรับยอด"}
                      </span>
                      <i
                        className={cx("fa-solid", selectedSessionId === session.id ? "fa-chevron-up" : "fa-chevron-down", "count-session-chevron")}
                        aria-hidden="true"
                      />
                    </button>
                    <div className="count-session-side">
                      <span>{thaiDateTime(session.createdAt)}</span>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => onPrintSession(session)}
                        aria-label={`พิมพ์ใบนับ ${thaiDate(session.date)}`}
                        title="พิมพ์ใบนับ"
                      >
                        <i className="fa-solid fa-print" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
