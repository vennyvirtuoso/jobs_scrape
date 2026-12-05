"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  GraduationCap,
  IndianRupee,
  Lock,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { JobPosting } from "@/lib/types";
import {
  computeTimelineStatus,
  HIRING_TIMELINE_ENTRIES,
  isMonthInCycle,
  RECRUITING_MONTHS,
  type HiringCycleEntry,
  type TimelineStatus,
  type TimelineTrack,
} from "@/lib/hiringTimeline";

type TimelineBucketFilter = "all" | "open_now" | "pending" | "closed" | "watchlist";
type PersonalOverride = "auto" | "watching" | "applied" | "closed";

interface NewGradTimelineProps {
  jobs: JobPosting[];
  onSelectCompanyInFeed: (companySlug: string) => void;
}

const STORAGE_KEY = "grad_timeline_status_v1";

const STATUS_META: Record<
  TimelineStatus,
  { label: string; bg: string; fg: string; order: number }
> = {
  open_live_ats: {
    label: "Open Now (Live ATS)",
    bg: "var(--comp-soft)",
    fg: "var(--comp)",
    order: 0,
  },
  open_window: {
    label: "Window Open Now",
    bg: "var(--comp-soft)",
    fg: "var(--comp)",
    order: 1,
  },
  upcoming_soon: {
    label: "Upcoming Soon",
    bg: "var(--amber-soft)",
    fg: "var(--amber)",
    order: 2,
  },
  pending_later: {
    label: "Pending Later in Cycle",
    bg: "var(--brand-soft)",
    fg: "var(--brand)",
    order: 3,
  },
  likely_closed: {
    label: "Likely Closed (Done)",
    bg: "var(--bg-subtle)",
    fg: "var(--text-muted)",
    order: 4,
  },
};

export function NewGradTimeline({
  jobs,
  onSelectCompanyInFeed,
}: NewGradTimelineProps) {
  // Initialize safely for SSR/client consistency, then sync to exact local browser month
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [bucketFilter, setBucketFilter] = useState<TimelineBucketFilter>("all");
  const [trackFilter, setTrackFilter] = useState<"all" | TimelineTrack>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [overrides, setOverrides] = useState<Record<string, PersonalOverride>>({});

  useEffect(() => {
    setCurrentMonth(new Date().getMonth() + 1);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setOverrides(JSON.parse(raw) as Record<string, PersonalOverride>);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setPersonalOverride = useCallback(
    (id: string, value: PersonalOverride) => {
      setOverrides((prev) => {
        const next = { ...prev };
        if (value === "auto") {
          delete next[id];
        } else {
          next[id] = value;
        }
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    },
    []
  );

  // Count live Entry Level (0-1y) + Intern jobs per companySlug from the 4h ATS feed
  const liveEntryCountsBySlug = useMemo(() => {
    const counts = new Map<string, number>();
    for (const j of jobs) {
      if (j.experienceLevel === "new-grad" || j.experienceLevel === "intern") {
        counts.set(j.companySlug, (counts.get(j.companySlug) || 0) + 1);
      }
    }
    return counts;
  }, [jobs]);

  const enrichedEntries = useMemo(() => {
    return HIRING_TIMELINE_ENTRIES.map((entry) => {
      const liveEntryJobsCount = entry.companySlug
        ? liveEntryCountsBySlug.get(entry.companySlug) || 0
        : 0;
      const computedStatus = computeTimelineStatus(
        entry,
        currentMonth,
        liveEntryJobsCount
      );
      const personalStatus: PersonalOverride = overrides[entry.id] || "auto";
      const effectiveClosed =
        personalStatus === "closed" ||
        (personalStatus === "auto" && computedStatus === "likely_closed");

      return {
        entry,
        liveEntryJobsCount,
        computedStatus,
        personalStatus,
        effectiveClosed,
      };
    }).sort((a, b) => {
      const orderDiff =
        STATUS_META[a.computedStatus].order - STATUS_META[b.computedStatus].order;
      if (orderDiff !== 0) return orderDiff;
      return b.liveEntryJobsCount - a.liveEntryJobsCount;
    });
  }, [liveEntryCountsBySlug, currentMonth, overrides]);

  const stats = useMemo(() => {
    let openNow = 0;
    let pending = 0;
    let closed = 0;
    let watchlist = 0;

    for (const item of enrichedEntries) {
      if (
        item.personalStatus === "watching" ||
        item.personalStatus === "applied"
      ) {
        watchlist++;
      }
      if (item.effectiveClosed) {
        closed++;
      } else if (
        item.computedStatus === "open_live_ats" ||
        item.computedStatus === "open_window"
      ) {
        openNow++;
      } else {
        pending++;
      }
    }

    return {
      total: enrichedEntries.length,
      openNow,
      pending,
      closed,
      watchlist,
    };
  }, [enrichedEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedEntries.filter((item) => {
      const { entry, computedStatus, personalStatus, effectiveClosed } = item;

      if (bucketFilter === "open_now") {
        if (
          effectiveClosed ||
          (computedStatus !== "open_live_ats" && computedStatus !== "open_window")
        ) {
          return false;
        }
      } else if (bucketFilter === "pending") {
        if (
          effectiveClosed ||
          (computedStatus !== "upcoming_soon" && computedStatus !== "pending_later")
        ) {
          return false;
        }
      } else if (bucketFilter === "closed") {
        if (!effectiveClosed) return false;
      } else if (bucketFilter === "watchlist") {
        if (personalStatus !== "watching" && personalStatus !== "applied") {
          return false;
        }
      }

      if (trackFilter !== "all" && !entry.tracks.includes(trackFilter)) {
        return false;
      }

      if (q) {
        const hay = `${entry.company} ${entry.roles} ${entry.mtechNotes} ${entry.tracks.join(" ")} ${entry.cycleLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [enrichedEntries, bucketFilter, trackFilter, searchQuery]);

  const currentMonthLabel =
    RECRUITING_MONTHS.find((m) => m.monthNum === currentMonth)?.label || "Now";

  return (
    <div className="space-y-6">
      {/* Timeline Header Info */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Calendar className="w-5 h-5" style={{ color: "var(--brand)" }} aria-hidden="true" />
            Annual New Grad &amp; M.Tech Hiring Timeline (India &gt;20 LPA)
          </h2>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: "var(--text-secondary)" }}>
            Tracks yearly recruiting cycles (Jul → Jun) across 24 major AI/ML, SDE, EE/Silicon &amp; Quant employers. Live ATS openings from our 4h feed automatically highlight as{" "}
            <strong style={{ color: "var(--comp)" }}>Open Now (Live ATS)</strong>.
          </p>
        </div>
        <div
          className="inline-flex items-center gap-2 text-xs font-mono-code px-3 py-1.5 rounded-lg border self-start md:self-auto"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          <Clock className="w-3.5 h-3.5" style={{ color: "var(--brand)" }} aria-hidden="true" />
          <span>Current Cycle Month: {currentMonthLabel}</span>
        </div>
      </div>

      {/* Cycle Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" role="group" aria-label="Timeline status buckets">
        <button
          type="button"
          onClick={() => setBucketFilter("all")}
          aria-pressed={bucketFilter === "all"}
          className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            backgroundColor: bucketFilter === "all" ? "var(--brand-soft)" : "var(--bg-surface)",
            borderColor: bucketFilter === "all" ? "var(--brand)" : "var(--border-subtle)",
          }}
        >
          <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            All Tracked Cycles
          </div>
          <div className="text-2xl font-bold font-mono-code mt-1">{stats.total}</div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Major &gt;20 LPA employers
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter(bucketFilter === "open_now" ? "all" : "open_now")}
          aria-pressed={bucketFilter === "open_now"}
          className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            backgroundColor: bucketFilter === "open_now" ? "var(--comp-soft)" : "var(--bg-surface)",
            borderColor: bucketFilter === "open_now" ? "var(--comp)" : "var(--border-subtle)",
          }}
        >
          <div className="text-xs font-medium flex items-center gap-1" style={{ color: "var(--text-secondary)" }}>
            <Flame className="w-3.5 h-3.5" style={{ color: "var(--comp)" }} aria-hidden="true" />
            Open / Active Now
          </div>
          <div className="text-2xl font-bold font-mono-code mt-1">{stats.openNow}</div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Live ATS or open window
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter(bucketFilter === "pending" ? "all" : "pending")}
          aria-pressed={bucketFilter === "pending"}
          className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            backgroundColor: bucketFilter === "pending" ? "var(--amber-soft)" : "var(--bg-surface)",
            borderColor: bucketFilter === "pending" ? "var(--amber)" : "var(--border-subtle)",
          }}
        >
          <div className="text-xs font-medium flex items-center gap-1" style={{ color: "var(--text-secondary)" }}>
            <BellRing className="w-3.5 h-3.5" style={{ color: "var(--amber)" }} aria-hidden="true" />
            Upcoming / Pending
          </div>
          <div className="text-2xl font-bold font-mono-code mt-1">{stats.pending}</div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Opening later in cycle
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter(bucketFilter === "closed" ? "all" : "closed")}
          aria-pressed={bucketFilter === "closed"}
          className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            backgroundColor: bucketFilter === "closed" ? "var(--bg-subtle)" : "var(--bg-surface)",
            borderColor: bucketFilter === "closed" ? "var(--border-strong)" : "var(--border-subtle)",
          }}
        >
          <div className="text-xs font-medium flex items-center gap-1" style={{ color: "var(--text-secondary)" }}>
            <Lock className="w-3.5 h-3.5" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
            Likely Closed (Done)
          </div>
          <div className="text-2xl font-bold font-mono-code mt-1">{stats.closed}</div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Main window passed
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter(bucketFilter === "watchlist" ? "all" : "watchlist")}
          aria-pressed={bucketFilter === "watchlist"}
          className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer col-span-2 lg:col-span-1"
          style={{
            backgroundColor: bucketFilter === "watchlist" ? "var(--brand-soft)" : "var(--bg-surface)",
            borderColor: bucketFilter === "watchlist" ? "var(--brand)" : "var(--border-subtle)",
          }}
        >
          <div className="text-xs font-medium flex items-center gap-1" style={{ color: "var(--text-secondary)" }}>
            <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "var(--brand)" }} aria-hidden="true" />
            My Watchlist / Applied
          </div>
          <div className="text-2xl font-bold font-mono-code mt-1">{stats.watchlist}</div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Saved in this browser
          </div>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div
        className="p-4 rounded-2xl border flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search company, M.Tech role, NVIDIA, Google, Tower Research..."
            aria-label="Search hiring timeline"
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm border"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg p-0.5 border"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
            role="group"
            aria-label="Filter timeline by track"
          >
            {(["all", "AI/ML", "SDE", "EE/Silicon", "Quant"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTrackFilter(t)}
                aria-pressed={trackFilter === t}
                className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: trackFilter === t ? "var(--bg-surface)" : "transparent",
                  color: trackFilter === t ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                {t === "all" ? "All Tracks" : t}
              </button>
            ))}
          </div>

          {(bucketFilter !== "all" || trackFilter !== "all" || searchQuery !== "") && (
            <button
              type="button"
              onClick={() => {
                setBucketFilter("all");
                setTrackFilter("all");
                setSearchQuery("");
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{ color: "var(--brand)" }}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Timeline Rows */}
      {filteredEntries.length === 0 ? (
        <div
          className="text-center py-12 px-6 rounded-2xl border"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <p className="text-sm font-medium">No hiring cycles match your filter.</p>
          <button
            type="button"
            onClick={() => {
              setBucketFilter("all");
              setTrackFilter("all");
              setSearchQuery("");
            }}
            className="mt-3 px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--brand)" }}
          >
            Show All {stats.total} Cycles
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map(
            ({ entry, liveEntryJobsCount, computedStatus, personalStatus, effectiveClosed }) => {
              const meta = STATUS_META[computedStatus];
              return (
                <article
                  key={entry.id}
                  className="p-4 sm:p-5 rounded-2xl border space-y-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor:
                      personalStatus === "applied"
                        ? "var(--comp)"
                        : computedStatus === "open_live_ats"
                          ? "var(--comp)"
                          : "var(--border-subtle)",
                    opacity: effectiveClosed && personalStatus !== "applied" ? 0.85 : 1,
                  }}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold tracking-tight">
                          {entry.company}
                        </h3>
                        <span
                          className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {entry.tier}
                        </span>
                        <span
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                          style={{ backgroundColor: meta.bg, color: meta.fg }}
                        >
                          {meta.label}
                        </span>
                        {personalStatus === "watching" && (
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: "var(--brand-soft)",
                              color: "var(--brand)",
                            }}
                          >
                            Watching
                          </span>
                        )}
                        {personalStatus === "applied" && (
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: "var(--comp-soft)",
                              color: "var(--comp)",
                            }}
                          >
                            Applied
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="inline-flex items-center gap-1 font-semibold font-mono-code px-2.5 py-1 rounded-lg"
                          style={{
                            backgroundColor: "var(--comp-soft)",
                            color: "var(--comp)",
                          }}
                        >
                          <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                          {entry.estimatedBaseLpa}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 font-medium px-2.5 py-1 rounded-lg"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          Main Window: {entry.cycleLabel}
                        </span>
                        {entry.tracks.map((tr) => (
                          <span
                            key={tr}
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                            style={{
                              backgroundColor: "var(--brand-soft)",
                              color: "var(--brand)",
                            }}
                          >
                            {tr}
                          </span>
                        ))}
                      </div>

                      <div className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                        {entry.roles}
                      </div>

                      <p
                        className="text-xs leading-relaxed flex items-start gap-1.5"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <GraduationCap className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          {entry.mtechNotes}
                          {entry.secondaryWindow ? ` · ${entry.secondaryWindow}` : ""}
                        </span>
                      </p>
                    </div>

                    {/* Right Actions */}
                    <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-2 shrink-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.companySlug && liveEntryJobsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onSelectCompanyInFeed(entry.companySlug!)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                            style={{ backgroundColor: "var(--comp)" }}
                          >
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            View {liveEntryJobsCount} Live {liveEntryJobsCount === 1 ? "Role" : "Roles"}
                          </button>
                        )}
                        <a
                          href={entry.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-strong)",
                            color: "var(--text-primary)",
                          }}
                        >
                          Careers Portal
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>

                      <label className="inline-flex items-center gap-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
                        <span>Track:</span>
                        <select
                          value={personalStatus}
                          onChange={(e) =>
                            setPersonalOverride(entry.id, e.target.value as PersonalOverride)
                          }
                          aria-label={`Personal status for ${entry.company}`}
                          className="px-2 py-1 rounded-lg text-xs border cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <option value="auto">Auto ({meta.label.split(" ")[0]})</option>
                          <option value="watching">Watching</option>
                          <option value="applied">Applied</option>
                          <option value="closed">Marked Closed</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  {/* 12-Month Visual Cycle Bar (Jul -> Jun) */}
                  <div className="pt-2 border-t" style={{ borderColor: "var(--border-subtle)" }}>
                    <div className="grid grid-cols-12 gap-1">
                      {RECRUITING_MONTHS.map((m) => {
                        const active = isMonthInCycle(
                          m.monthNum,
                          entry.openMonth,
                          entry.closeMonth
                        );
                        const isCurrent = m.monthNum === currentMonth;
                        return (
                          <div
                            key={m.label}
                            title={`${m.label}: ${active ? "Active hiring window" : "Off-peak"}${isCurrent ? " (Current month)" : ""}`}
                            className="text-center"
                          >
                            <div
                              className="h-2 rounded-sm transition-colors"
                              style={{
                                backgroundColor: active
                                  ? effectiveClosed
                                    ? "var(--border-strong)"
                                    : "var(--brand)"
                                  : "var(--bg-subtle)",
                                outline: isCurrent ? "2px solid var(--amber)" : "none",
                                outlineOffset: "1px",
                              }}
                            />
                            <div
                              className="text-[10px] font-mono-code mt-1"
                              style={{
                                color: isCurrent
                                  ? "var(--amber)"
                                  : active
                                    ? "var(--text-primary)"
                                    : "var(--text-muted)",
                                fontWeight: isCurrent ? 700 : 400,
                              }}
                            >
                              {m.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
