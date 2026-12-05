"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  KeyRound,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import type { SyncRunSummary } from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

type ThemeChoice = "system" | "light" | "dark";

interface SourcesSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  summary: SyncRunSummary | null;
  refreshIntervalHours: number;
  lastSyncedAt: string | null;
  aggregatorsEnabled: { adzuna: boolean; jsearch: boolean };
  onManualSync: () => void;
  isSyncing: boolean;
}

export function SourcesSettingsDialog({
  open,
  onClose,
  summary,
  refreshIntervalHours,
  lastSyncedAt,
  aggregatorsEnabled,
  onManualSync,
  isSyncing,
}: SourcesSettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [theme, setTheme] = useState<ThemeChoice>("system");
  const [systemPref, setSystemPref] = useState<"light" | "dark">("light");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("color-scheme");
      if (stored === "light" || stored === "dark") {
        setTheme(stored);
      } else {
        setTheme("system");
      }
    } catch {
      setTheme("system");
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemPref(mq.matches ? "dark" : "light");
    const onChange = (e: MediaQueryListEvent) =>
      setSystemPref(e.matches ? "dark" : "light");
    mq.addEventListener("change", onChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === "color-scheme") {
        const next = e.newValue === "light" || e.newValue === "dark" ? e.newValue : "system";
        setTheme(next);
        const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
        if (meta) meta.content = next === "system" ? "light dark" : next;
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const applyTheme = (next: ThemeChoice) => {
    setTheme(next);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) {
      meta.content = next === "system" ? "light dark" : next;
    }
    try {
      if (next === "system") {
        localStorage.removeItem("color-scheme");
      } else {
        localStorage.setItem("color-scheme", next);
      }
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === "undefined") return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="radar-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div
        className="flex items-center justify-between gap-4 px-6 py-4 border-b"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div>
          <h1 id={titleId} className="text-lg font-bold tracking-tight flex items-center gap-2">
            <Activity className="w-5 h-5" style={{ color: "var(--brand)" }} aria-hidden="true" />
            Live Sources, 4h Schedule & Settings
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Hybrid direct ATS scraping + optional aggregator connectors + appearance
          </p>
        </div>

        <form method="dialog">
          <button
            type="submit"
            aria-label="Close sources and settings dialog"
            className="p-2 rounded-lg cursor-pointer"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>

      <div className="overflow-y-auto px-6 py-5 space-y-6">
        {/* Appearance (3-state control in Settings panel per Modern Web Guidance) */}
        <section aria-label="Color theme preference">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-2.5" style={{ color: "var(--text-muted)" }}>
            Appearance
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "system", label: `System (${systemPref})`, icon: Monitor },
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyTheme(opt.id)}
                  aria-pressed={active}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--brand-soft)" : "var(--bg-surface)",
                    borderColor: active ? "var(--brand)" : "var(--border-subtle)",
                    color: active ? "var(--brand)" : "var(--text-primary)",
                  }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Source Pipeline Health */}
        <section aria-label="Data source status">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Hybrid Source Pipeline ({summary ? `${(summary.durationMs / 1000).toFixed(1)}s last run` : "Pending"})
            </h2>
            <button
              type="button"
              onClick={onManualSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--brand-soft)",
                color: "var(--brand)",
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} aria-hidden="true" />
              {isSyncing ? "Syncing..." : "Run Sync Now"}
            </button>
          </div>

          <div className="space-y-2">
            {(summary?.sources || []).map((src) => (
              <div
                key={src.source}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-sm"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <div className="font-medium flex items-center gap-2">
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{
                        backgroundColor:
                          src.status === "ok"
                            ? "var(--comp)"
                            : src.status === "skipped"
                              ? "var(--text-muted)"
                              : "var(--amber)",
                      }}
                    />
                    {src.source}
                  </div>
                  {src.note && (
                    <div className="text-xs mt-0.5 font-mono-code" style={{ color: "var(--text-muted)" }}>
                      {src.note}
                    </div>
                  )}
                </div>
                <div className="font-mono-code text-xs" style={{ color: "var(--text-secondary)" }}>
                  {src.status === "skipped"
                    ? "Optional · Inactive"
                    : `${src.boardsSucceeded}/${src.boardsChecked} boards · ${src.matchedJobs} matched`}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Compensation >20 LPA & Auto-Refresh Info */}
        <section
          className="p-4 rounded-xl border space-y-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          <div className="font-semibold text-sm flex items-center gap-1.5" style={{ color: "var(--text-primary)" }}>
            <ShieldCheck className="w-4 h-4" style={{ color: "var(--comp)" }} aria-hidden="true" />
            How the &gt;₹20 LPA Base &amp; 4-Hour Refresh Work
          </div>
          <p>
            <strong>1. Hard Salary Floor:</strong> Any full-time listing with an explicit INR salary under ₹20 LPA is automatically rejected. Explicit salaries ≥ ₹20 LPA are tagged <em>Verified ≥20 LPA</em>.
          </p>
          <p>
            <strong>2. Curated Tier-1 Employers:</strong> Because most Indian company ATS pages (OpenAI, Anthropic, Databricks, Rubrik, Sarvam AI, Together AI, Cerebras, Tenstorrent, Tower Research, IMC, Stripe, Waymo, etc.) omit INR base numbers in the JD, only verified Tier-1 AI/Silicon/Quant/Product companies with known MS/New-Grad fixed base ≥ ₹20 LPA are tracked.
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--brand)" }} aria-hidden="true" />
            <span>
              <strong>Auto-Refresh every {refreshIntervalHours} hours:</strong> Powered by Vercel Cron (<code>0 */4 * * *</code>) in production and an automatic Node.js background scheduler locally. Last synced {formatRelativeTime(lastSyncedAt)}.
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--brand)" }} aria-hidden="true" />
            <span>
              <strong>Optional Aggregators:</strong> Adzuna India ({aggregatorsEnabled.adzuna ? "Active" : "Not configured"}) &amp; JSearch ({aggregatorsEnabled.jsearch ? "Active" : "Not configured"}). Add keys in <code>.env.local</code> or Vercel Environment Variables anytime.
            </span>
          </p>
        </section>
      </div>

      <div
        className="flex justify-end px-6 py-3.5 border-t"
        style={{
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--bg-subtle)",
        }}
      >
        <form method="dialog">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--brand)" }}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Done
          </button>
        </form>
      </div>
    </dialog>
  );
}
