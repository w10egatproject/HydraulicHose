"use client";

import { useState } from "react";
import type { OutputRecord, PrintCheckSession } from "../_lib/types";
import { formatNumber, thaiDate, thaiDateTime } from "../_lib/format";

export type PrintRequest =
  | { kind: "count"; session: PrintCheckSession }
  | { kind: "ticket"; output: OutputRecord }
  | null;

function diffText(diff: number | null): string {
  if (diff === null) return "—";
  if (diff < 0) return `-${formatNumber(Math.abs(diff))}`;
  if (diff > 0) return `+${formatNumber(diff)}`;
  return "0";
}

export function PrintSheets({ request }: { request: PrintRequest }) {
  if (!request) return null;

  return (
    <div className="print-root" aria-hidden="true">
      {request.kind === "count" ? (
        <CountSheet session={request.session} />
      ) : (
        <AssemblyTicket output={request.output} />
      )}
    </div>
  );
}

function CountSheet({ session }: { session: PrintCheckSession }) {
  const counted = session.lines.filter((line) => line.counted !== null);
  return (
    <article className="print-sheet">
      <header className="print-head">
        <div className="print-brand">
          <span className="print-logo">BEML</span>
          <div>
            <strong>คลังอะไหล่ BEML</strong>
            <span>HYDRAULIC HOSE · FITTING · SLEEVE</span>
          </div>
        </div>
        <div className="print-head-meta">
          <strong>ใบนับสต็อกอะไหล่</strong>
          <small>เอกสารตรวจสอบสต็อก · พิมพ์เมื่อ {thaiDateTime(new Date())}</small>
        </div>
      </header>

      <div className="print-info">
        <div>
          <span>วันที่นับ</span>
          <strong>{thaiDate(session.date)}</strong>
        </div>
        <div>
          <span>ผู้บันทึก</span>
          <strong>{session.recorder}</strong>
        </div>
        <div>
          <span>ขอบเขต</span>
          <strong>{session.scope}</strong>
        </div>
        <div>
          <span>การปรับยอด</span>
          <strong>{session.adjust ? "ปรับยอดตามผลนับ" : "ไม่ปรับยอด"}</strong>
        </div>
      </div>

      <table className="print-table">
        <thead>
          <tr>
            <th className="col-no">#</th>
            <th className="col-code">รหัส</th>
            <th>รายการ</th>
            <th className="col-system">หมวด</th>
            <th className="col-num">คงเหลือ</th>
            <th className="col-num">นับจริง</th>
            <th className="col-num">ผลต่าง</th>
            <th className="col-note">หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          {session.lines.map((line, index) => (
            <tr key={line.code}>
              <td className="col-no">{index + 1}</td>
              <td className="col-code">{line.code}</td>
              <td>{line.name}</td>
              <td>{line.system}</td>
              <td className="col-num">{formatNumber(line.bookBalance)}</td>
              <td className="col-num">{line.counted === null ? "" : formatNumber(line.counted)}</td>
              <td className="col-num">{diffText(line.difference)}</td>
              <td className="col-note">{line.note}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="print-summary">
        <span>นับทั้งหมด {formatNumber(counted.length)} รายการ</span>
        <span>ต่าง {formatNumber(session.differenceCount)} รายการ</span>
        <span>ขาด {formatNumber(session.shortageCount)}</span>
        <span>เกิน {formatNumber(session.surplusCount)}</span>
      </div>

      {session.note ? <p className="print-note">หมายเหตุรอบ: {session.note}</p> : null}

      <div className="print-signatures">
        <div>
          <span>ผู้บันทึก / ผู้ตรวจนับ</span>
          <i />
          <small>{session.recorder}</small>
        </div>
        <div>
          <span>ผู้ตรวจสอบ</span>
          <i />
          <small>วันที่ ......../......../........</small>
        </div>
        <div>
          <span>ผู้อนุมัติ</span>
          <i />
          <small>วันที่ ......../......../........</small>
        </div>
      </div>

      <footer className="print-foot">
        <span>เอกสารนี้สร้างจากระบบคลังอะไหล่ BEML</span>
        <span>{session.id}</span>
      </footer>
    </article>
  );
}

function AssemblyTicket({ output }: { output: OutputRecord }) {
  const parts = [
    { label: "Hose", code: output.hoseCode, name: output.hoseName, qty: output.hoseQty, unit: output.hoseUnit },
    {
      label: "Fitting 1",
      code: output.fitting1Code,
      name: output.fitting1Name,
      qty: output.fitting1Qty,
      unit: "ชิ้น",
    },
    {
      label: "Fitting 2",
      code: output.fitting2Code,
      name: output.fitting2Name,
      qty: output.fitting2Qty,
      unit: "ชิ้น",
    },
    {
      label: "Sleeve",
      code: output.sleeveCode,
      name: output.sleeveName,
      qty: output.sleeveQty,
      unit: "ชิ้น",
    },
  ].filter((part) => part.code && part.qty);

  return (
    <article className="print-sheet ticket-sheet">
      <header className="print-head">
        <div className="print-brand">
          <span className="print-logo">BEML</span>
          <div>
            <strong>คลังอะไหล่ BEML</strong>
            <span>HYDRAULIC HOSE · FITTING · SLEEVE</span>
          </div>
        </div>
        <div className="print-head-meta">
          <strong>ใบประกอบ / เบิกวัสดุ</strong>
          <small>เอกสารประกอบสาย · พิมพ์เมื่อ {thaiDateTime(new Date())}</small>
        </div>
      </header>

      <div className="ticket-print-code">
        <div>
          <span>รหัสงาน</span>
          <strong>{output.code}</strong>
        </div>
        <div className="ticket-print-meta">
          <span>วันที่ผลิต {thaiDate(output.date)}</span>
          <span>ผู้บันทึก {output.recorder || "—"}</span>
        </div>
      </div>

      <div className="print-info">
        <div>
          <span>แผนก</span>
          <strong>{output.department || "—"}</strong>
        </div>
        <div>
          <span>W/O</span>
          <strong>{output.workOrder || "—"}</strong>
        </div>
        <div>
          <span>เบิกใช้งาน</span>
          <strong>{output.purpose || "—"}</strong>
        </div>
        <div>
          <span>องศา</span>
          <strong>{output.angle}°</strong>
        </div>
      </div>

      <table className="print-table ticket-table">
        <thead>
          <tr>
            <th className="col-no">#</th>
            <th className="col-code">รหัส</th>
            <th>รายการ</th>
            <th className="col-num">จำนวน</th>
            <th className="col-unit">หน่วย</th>
          </tr>
        </thead>
        <tbody>
          {parts.map((part, index) => (
            <tr key={part.label}>
              <td className="col-no">{index + 1}</td>
              <td className="col-code">{part.code}</td>
              <td>
                {part.name}
                <small className="print-part-label">{part.label}</small>
              </td>
              <td className="col-num">{formatNumber(part.qty)}</td>
              <td className="col-unit">{part.unit}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {output.note ? <p className="print-note">หมายเหตุ: {output.note}</p> : null}

      {output.photoUrl ? <PrintPhoto url={output.photoUrl} /> : null}

      <div className="print-signatures">
        <div>
          <span>ผู้ประกอบ / ผู้เบิก</span>
          <i />
          <small>{output.recorder || "................................"}</small>
        </div>
        <div>
          <span>ผู้ตรวจสอบ</span>
          <i />
          <small>วันที่ ......../......../........</small>
        </div>
        <div>
          <span>ผู้รับงาน / แผนก</span>
          <i />
          <small>วันที่ ......../......../........</small>
        </div>
      </div>

      <footer className="print-foot">
        <span>มูลค่าตามราคาในชีต ฿{formatNumber(output.totalValue)}</span>
        <span>{output.id}</span>
      </footer>
    </article>
  );
}

function PrintPhoto({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <div className="print-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="รูปงานประกอบ" onError={() => setFailed(true)} />
      <span>รูปงานที่แนบ</span>
    </div>
  );
}
