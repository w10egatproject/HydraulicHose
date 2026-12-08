"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type {
  AppData,
  InputRecord,
  InventoryItem,
  MovementPayload,
  MovementResponse,
  OutputRecord,
  PrintCheckSession,
  ViewKey,
} from "../_lib/types";
import { cx, formatNumber, timeAgo } from "../_lib/format";
import { DashboardView } from "./DashboardView";
import { InputView } from "./InputView";
import { OutputView } from "./OutputView";
import { InventoryView } from "./InventoryView";
import { PrintCheckView } from "./PrintCheckView";
import { ItemDrawer } from "./ItemDrawer";
import { PrintSheets, type PrintRequest } from "./PrintSheets";
import type { ToastTone } from "./view-types";

const RECORDER_KEY = "beml.recorder.v1";
const VIEWS: ViewKey[] = ["dashboard", "input", "output", "inventory", "printcheck"];
const VIEW_EVENT = "beml:view";
const RECORDER_EVENT = "beml:recorder";
const EMPTY_INVENTORY: InventoryItem[] = [];
const EMPTY_INPUTS: InputRecord[] = [];
const EMPTY_OUTPUTS: OutputRecord[] = [];
const EMPTY_COUNTS: PrintCheckSession[] = [];

type ToastState = { message: string; tone: ToastTone; nonce: number } | null;

type PrefillState = { view: ViewKey; code: string; nonce: number } | null;

const NAV_ITEMS: Array<{
  key: ViewKey;
  label: string;
  short: string;
  icon: string;
  group: "daily" | "stock";
}> = [
  { key: "dashboard", label: "ภาพรวมหน้างาน", short: "ภาพรวม", icon: "fa-gauge-high", group: "daily" },
  { key: "input", label: "รับเข้า", short: "รับเข้า", icon: "fa-arrow-down", group: "daily" },
  { key: "output", label: "เบิก / ประกอบสาย", short: "ประกอบ", icon: "fa-screwdriver-wrench", group: "daily" },
  { key: "inventory", label: "คลังอะไหล่", short: "คลัง", icon: "fa-boxes-stacked", group: "stock" },
  { key: "printcheck", label: "นับสต็อก / ตรวจพิมพ์", short: "นับสต็อก", icon: "fa-clipboard-check", group: "stock" },
];

const VIEW_TITLES: Record<ViewKey, string> = {
  dashboard: "ภาพรวมหน้างาน",
  input: "รับเข้า",
  output: "เบิก / ประกอบสาย",
  inventory: "คลังอะไหล่",
  printcheck: "นับสต็อก / ตรวจพิมพ์",
};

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

function readHashView(): ViewKey {
  if (typeof window === "undefined") return "dashboard";
  const hash = window.location.hash.replace(/^#/, "");
  return VIEWS.includes(hash as ViewKey) ? (hash as ViewKey) : "dashboard";
}

function subscribeView(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  window.addEventListener(VIEW_EVENT, callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener(VIEW_EVENT, callback);
  };
}

function getRecorderSnapshot(): string {
  try {
    return window.localStorage.getItem(RECORDER_KEY) ?? "";
  } catch {
    return "";
  }
}

function subscribeRecorder(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(RECORDER_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(RECORDER_EVENT, callback);
  };
}

export function AppShell({ initialData }: { initialData?: AppData } = {}) {
  const [data, setData] = useState<AppData | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const view = useSyncExternalStore(subscribeView, readHashView, () => "dashboard" as ViewKey);
  const recorder = useSyncExternalStore(subscribeRecorder, getRecorderSnapshot, () => "");
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [prefill, setPrefill] = useState<PrefillState>(null);
  const [printRequest, setPrintRequest] = useState<PrintRequest>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    setToast({ message, tone, nonce: Date.now() + Math.random() });
  }, []);

  const loadData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch(`/api/app-data?t=${Date.now()}`, { cache: "no-store" });
      const json = (await response.json()) as AppData | { status: string; message?: string };
      if (!response.ok || json.status !== "success") {
        throw new Error("message" in json && json.message ? json.message : "ไม่สามารถโหลดข้อมูลได้");
      }
      setData(json as AppData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลได้");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const firstLoad = initialData
      ? null
      : window.setTimeout(() => {
          void loadData(true);
        }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadData(false);
    }, 90_000);
    return () => {
      if (firstLoad) window.clearTimeout(firstLoad);
      window.clearInterval(interval);
    };
  }, [loadData, initialData]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.nonce === toast.nonce ? null : current));
    }, 4800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!setupOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [setupOpen]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) setUserMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    if (!printRequest) return;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setPrintRequest(null);
    };
    window.addEventListener("afterprint", finish);
    const printTimer = window.setTimeout(() => window.print(), 250);
    const fallbackTimer = window.setTimeout(finish, 60_000);
    return () => {
      window.removeEventListener("afterprint", finish);
      window.clearTimeout(printTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [printRequest]);

  useEffect(() => {
    document.title = `${VIEW_TITLES[view]} — คลังอะไหล่ BEML`;
  }, [view]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (event.key === "Escape") {
        setSetupOpen(false);
        if (typing) target?.blur();
        return;
      }
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const setRecorder = useCallback((name: string) => {
    try {
      window.localStorage.setItem(RECORDER_KEY, name);
    } catch {
      // browser may block storage; the current session still keeps the value in the input
    }
    window.dispatchEvent(new Event(RECORDER_EVENT));
  }, []);

  const navigate = useCallback((next: ViewKey) => {
    setSelectedItem(null);
    setPrefill(null);
    if (window.location.hash !== `#${next}`) {
      window.history.pushState(null, "", `#${next}`);
    }
    window.dispatchEvent(new Event(VIEW_EVENT));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const submitMovement = useCallback(
    async (payload: MovementPayload): Promise<MovementResponse> => {
      let response: Response;
      try {
        response = await fetch("/api/movements", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่");
      }
      let json: MovementResponse | { status: string; message?: string };
      try {
        json = await response.json();
      } catch {
        throw new Error("เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ");
      }
      if (!response.ok || json.status !== "success") {
        throw new Error("message" in json && json.message ? json.message : "บันทึกไม่สำเร็จ");
      }
      await new Promise((resolve) => window.setTimeout(resolve, 280));
      await loadData(false);
      return json as MovementResponse;
    },
    [loadData],
  );

  const startReceive = useCallback(
    (item?: InventoryItem) => {
      navigate("input");
      if (item) setPrefill({ view: "input", code: item.code, nonce: Date.now() });
    },
    [navigate],
  );

  const startAssembly = useCallback(
    (item?: InventoryItem) => {
      navigate("output");
      if (item) setPrefill({ view: "output", code: item.code, nonce: Date.now() });
    },
    [navigate],
  );

  const todayKey = data ? bangkokDateKey(new Date()) : "";
  const inventory = data?.inventory ?? EMPTY_INVENTORY;
  const inputs = data?.inputs ?? EMPTY_INPUTS;
  const outputs = data?.outputs ?? EMPTY_OUTPUTS;
  const counts = data?.counts ?? EMPTY_COUNTS;
  const todayInputs = useMemo(
    () => inputs.filter((record) => bangkokDateKey(record.date) === todayKey),
    [inputs, todayKey],
  );
  const todayOutputs = useMemo(
    () => outputs.filter((record) => bangkokDateKey(record.date) === todayKey),
    [outputs, todayKey],
  );
  const attentionCount = inventory.filter((item) => item.status !== "Normal").length;

  const navCounts: Partial<Record<ViewKey, number>> = {
    input: todayInputs.length,
    output: todayOutputs.length,
    inventory: inventory.length,
    printcheck: counts.length,
  };

  const mode = data?.meta.mode ?? "demo";
  const modeLabel =
    mode === "live" ? "เชื่อมชีตแล้ว" : mode === "readonly" ? "อ่านอย่างเดียว" : "โหมดตัวอย่าง";
  const modeDot = mode === "live" ? "live" : mode === "readonly" ? "danger" : "demo";
  const modeTitle =
    mode === "live"
      ? `อ่านข้อมูลจาก Google Sheet ล่าสุด ${data ? timeAgo(data.meta.lastUpdated) : ""}`
      : mode === "readonly"
        ? "อ่านข้อมูลได้ แต่ระบบปิดการบันทึกจนกว่าจะเชื่อมต่อชีตได้"
        : "ข้อมูลที่บันทึกเก็บในเครื่องนี้ ยังไม่เขียนลง Google Sheet";

  const shared = {
    data: data ?? {
      status: "success" as const,
      inventory: [],
      inputs: [],
      outputs: [],
      counts: [],
      meta: {
        mode: "demo" as const,
        isDemo: true,
        sheetUrl: "",
        sheetId: "",
        lastUpdated: "",
        warning: null,
        source: "demo" as const,
      },
    },
    recorder,
    setRecorder,
    submitMovement,
    refresh: loadData,
    refreshing,
    onNavigate: navigate,
    onSelectItem: setSelectedItem,
    onPrintSession: (session: PrintCheckSession) =>
      setPrintRequest({ kind: "count", session }),
    onPrintTicket: (output: OutputRecord) => setPrintRequest({ kind: "ticket", output }),
    onToast: showToast,
    onOpenSetup: () => setSetupOpen(true),
    prefill,
  };

  const navItemMarkup = NAV_ITEMS.map((item) => (
    <button
      key={item.key}
      type="button"
      className={cx("nav-item", view === item.key && "is-active")}
      onClick={() => navigate(item.key)}
      aria-current={view === item.key ? "page" : undefined}
      title={item.label}
      aria-label={item.label}
    >
      <span className="nav-icon" aria-hidden="true">
        <i className={`fa-solid ${item.icon}`} />
      </span>
      <span className="nav-label nav-label-full">{item.label}</span>
      <span className="nav-label nav-label-short">{item.short}</span>
      {navCounts[item.key] !== undefined ? (
        <span className="nav-count">{formatNumber(navCounts[item.key] ?? 0)}</span>
      ) : null}
    </button>
  ));

  return (
    <>
    <div className="app-frame">
      <header className="app-header">
        <div className="app-header-top">
          <div className="brand">
            <span className="brand-mark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/egat.png" alt="" width={48} height={48} />
            </span>
            <span className="brand-copy">
              <span className="brand-name">
                <strong>HYDRAULIC HOSE</strong>
                <i className="fa-solid fa-box brand-box" aria-hidden="true" />
              </span>
              <span className="brand-sub">HOSE INVENTORY · PRINTCHECK DASHBOARD</span>
            </span>
          </div>

          <div className="header-summary">
            <span>
              <i className="fa-solid fa-boxes-stacked" aria-hidden="true" />
              <strong>{formatNumber(inventory.length)}</strong> รายการ
            </span>
            <span className={cx("header-summary-alert", attentionCount > 0 && "is-warn")}>
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              <strong>{formatNumber(attentionCount)}</strong> ต้องจัดการ
            </span>
          </div>

          <div className="app-header-actions">
            <span className="header-mode" title={modeTitle}>
              <span className={cx("mode-dot", `mode-dot-${modeDot}`)} aria-hidden="true" />
              <span className="header-mode-label">{modeLabel}</span>
              {data?.meta.lastUpdated ? (
                <span className="header-mode-time">· {timeAgo(data.meta.lastUpdated)}</span>
              ) : null}
            </span>
            <button
              type="button"
              className="header-refresh"
              onClick={() => loadData(false)}
              disabled={refreshing}
              title="รีเฟรชข้อมูล"
              aria-label="รีเฟรชข้อมูล"
            >
              <i className={cx("fa-solid fa-rotate-right", refreshing && "is-spinning")} aria-hidden="true" />
              <span>รีเฟรชข้อมูล</span>
            </button>

            <div className="user-menu-wrap" ref={userMenuRef}>
              <button
                type="button"
                className="user-pill"
                onClick={() => setUserMenuOpen((open) => !open)}
                aria-haspopup="dialog"
                aria-expanded={userMenuOpen}
                title="ข้อมูลผู้บันทึกและการเชื่อมต่อ"
              >
                <i className="fa-solid fa-user" aria-hidden="true" />
                <span className="user-name">{recorder || "ผู้บันทึก"}</span>
                <i className="fa-solid fa-chevron-down" aria-hidden="true" />
              </button>

              {userMenuOpen ? (
                <div className="user-menu" role="dialog" aria-label="ข้อมูลผู้บันทึกและการเชื่อมต่อ">
                  <div className="user-menu-status" title={modeTitle}>
                    <span className={cx("mode-dot", `mode-dot-${modeDot}`)} aria-hidden="true" />
                    <div>
                      <strong>{modeLabel}</strong>
                      <span>
                        {data
                          ? `${mode === "live" ? "ซิงก์" : "อัปเดต"} ${timeAgo(data.meta.lastUpdated)}`
                          : "กำลังตรวจสอบข้อมูล"}
                      </span>
                    </div>
                  </div>

                  <label className="user-menu-field">
                    <span>ผู้บันทึก</span>
                    <input
                      value={recorder}
                      onChange={(event) => setRecorder(event.target.value)}
                      placeholder="ระบุชื่อผู้บันทึก"
                      autoComplete="name"
                      maxLength={80}
                    />
                  </label>

                  <div className="user-menu-links">
                    {data?.meta.sheetUrl ? (
                      <a
                        href={data.meta.sheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        เปิด Google Sheet
                        <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setSetupOpen(true);
                      }}
                    >
                      วิธีเชื่อมชีต
                      <i className="fa-solid fa-circle-question" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="app-nav-shell">
          <nav className="app-nav" aria-label="เมนูหลัก">
            <div className="nav-group" role="group" aria-label="งานประจำวัน">
              {navItemMarkup.slice(0, 3)}
            </div>
            <span className="nav-divider" aria-hidden="true" />
            <div className="nav-group" role="group" aria-label="คลังและตรวจสอบ">
              {navItemMarkup.slice(3)}
            </div>
          </nav>
        </div>
      </header>

      <div className="workspace-wrap">
        <main className="workspace">
          {data?.meta.warning ? (
            <div className={cx("app-notice", mode === "readonly" ? "app-notice-danger" : "app-notice-demo")}>
              <i
                className={cx(
                  "fa-solid",
                  mode === "readonly" ? "fa-triangle-exclamation" : "fa-circle-info",
                )}
                aria-hidden="true"
              />
              <p>{data.meta.warning}</p>
              {mode !== "readonly" ? (
                <button type="button" onClick={() => setSetupOpen(true)}>
                  วิธีเชื่อมชีต
                </button>
              ) : (
                <button type="button" onClick={() => loadData(false)}>
                  ลองเชื่อมใหม่
                </button>
              )}
            </div>
          ) : null}

          {error && !data ? (
            <div className="load-error">
              <span className="empty-icon">
                <i className="fa-solid fa-plug-circle-xmark" aria-hidden="true" />
              </span>
              <h2>โหลดข้อมูลไม่ได้</h2>
              <p>{error}</p>
              <button type="button" className="btn btn-primary" onClick={() => loadData(true)}>
                <i className="fa-solid fa-rotate-right" aria-hidden="true" /> ลองอีกครั้ง
              </button>
            </div>
          ) : loading && !data ? (
            <DashboardSkeleton />
          ) : data ? (
            <>
              {error ? (
                <div className="app-notice app-notice-danger">
                  <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
                  <p>{error}</p>
                  <button type="button" onClick={() => loadData(false)}>
                    ลองใหม่
                  </button>
                </div>
              ) : null}
              <div className="view-stage" key={view}>
                {view === "dashboard" ? (
                  <DashboardView
                    {...shared}
                    searchInputRef={searchRef}
                    onStartReceive={() => startReceive()}
                    onStartAssembly={() => startAssembly()}
                    attentionCount={attentionCount}
                  />
                ) : null}
                {view === "input" ? (
                  <InputView
                    key={prefill?.view === "input" ? `input-${prefill.nonce}` : "input"}
                    {...shared}
                    onStartAssembly={() => startAssembly()}
                    onOpenReceive={(item) => startReceive(item)}
                  />
                ) : null}
                {view === "output" ? (
                  <OutputView
                    key={prefill?.view === "output" ? `output-${prefill.nonce}` : "output"}
                    {...shared}
                    onOpenReceive={(item) => startReceive(item)}
                  />
                ) : null}
                {view === "inventory" ? (
                  <InventoryView
                    {...shared}
                    searchInputRef={searchRef}
                    onStartReceive={(item) => startReceive(item)}
                    onStartAssembly={(item) => startAssembly(item)}
                  />
                ) : null}
                {view === "printcheck" ? <PrintCheckView {...shared} /> : null}
              </div>
            </>
          ) : null}
        </main>
      </div>

      {selectedItem ? (
        <ItemDrawer
          key={selectedItem.code}
          item={selectedItem}
          inventory={inventory}
          inputs={inputs}
          outputs={outputs}
          counts={counts}
          onClose={() => setSelectedItem(null)}
          onReceive={(item) => startReceive(item)}
          onAssemble={(item) => startAssembly(item)}
        />
      ) : null}

      {setupOpen ? (
        <div className="drawer-backdrop" onClick={() => setSetupOpen(false)}>
          <aside
            className="drawer setup-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="drawer-head">
              <div>
                <h2 id="setup-title">ต่อระบบกับ Google Sheet</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setSetupOpen(false)} aria-label="ปิด">
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>
            <div className="drawer-body setup-body">
              <p>
                ตอนนี้ระบบทำงานในโหมด <strong>{modeLabel}</strong>{" "}
                {mode === "demo"
                  ? "ข้อมูลที่บันทึกจะเก็บในเครื่องนี้และยังไม่ลงชีตจริง"
                  : "ระบบแสดงข้อมูลจากชีตได้ แต่ยังบันทึกไม่ได้"}
                .
              </p>
              <ol className="setup-steps">
                <li>
                  <strong>วางสคริปต์ในชีต</strong>
                  <span>
                    เปิด Google Sheet → Extensions → Apps Script แล้ววางไฟล์{" "}
                    <code>google-apps-script/Code.gs</code> จากโปรเจกต์นี้
                  </span>
                </li>
                <li>
                  <strong>ตั้งรหัสลับและ Deploy</strong>
                  <span>
                    แก้ <code>TOKEN</code> ในสคริปต์ให้เป็นรหัสยาว ๆ ของคุณ แล้ว Deploy เป็น Web app
                    (Execute as: Me / Who has access: Anyone)
                  </span>
                </li>
                <li>
                  <strong>ใส่ค่าใน .env.local</strong>
                  <span>
                    เพิ่ม <code>GOOGLE_APPS_SCRIPT_URL</code> และ{" "}
                    <code>GOOGLE_APPS_SCRIPT_TOKEN</code> ให้ตรงกับที่ Deploy แล้วรีสตาร์ท dev server
                  </span>
                </li>
              </ol>
              <div className="setup-snippet">
                <span>my-app/.env.local</span>
                <code>GOOGLE_APPS_SCRIPT_URL=&quot;https://script.google.com/macros/s/.../exec&quot;</code>
                <code>GOOGLE_APPS_SCRIPT_TOKEN=&quot;ตั้งรหัสเดียวกับในสคริปต์&quot;</code>
              </div>
              <p className="setup-note">
                ระบบจะเปลี่ยนเป็น “เชื่อมชีตแล้ว” และเริ่มบันทึกลงแท็บ Input, Output, Inventory และ
                PrintCheckSessions ทันทีหลังรีสตาร์ท
              </p>
              <div className="setup-actions">
                {data?.meta.sheetUrl ? (
                  <a className="btn btn-secondary" href={data.meta.sheetUrl} target="_blank" rel="noreferrer">
                    เปิด Google Sheet <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                  </a>
                ) : null}
                <button type="button" className="btn btn-primary" onClick={() => setSetupOpen(false)}>
                  เข้าใจแล้ว
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      <nav className="mobile-nav" aria-label="เมนูมือถือ">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={cx("mobile-nav-item", view === item.key && "is-active")}
            onClick={() => navigate(item.key)}
            aria-current={view === item.key ? "page" : undefined}
          >
            <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
            <span>{item.short}</span>
          </button>
        ))}
      </nav>

      {toast ? (
        <div className={cx("toast", `toast-${toast.tone}`)} role={toast.tone === "error" ? "alert" : "status"}>
          <i
            className={cx(
              "fa-solid",
              toast.tone === "success"
                ? "fa-circle-check"
                : toast.tone === "error"
                  ? "fa-circle-exclamation"
                  : "fa-circle-info",
            )}
            aria-hidden="true"
          />
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="ปิดข้อความ">
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
      ) : null}

    </div>
    <PrintSheets request={printRequest} />
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="page-head">
        <div>
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
        </div>
      </div>
      <div className="skeleton skeleton-board" />
      <div className="dispatch-grid" style={{ marginTop: 16 }}>
        <div className="skeleton skeleton-map" />
        <div className="skeleton skeleton-side" />
      </div>
    </div>
  );
}
