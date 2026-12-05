"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  Filter,
  Flame,
  GraduationCap,
  IndianRupee,
  MapPin,
  Radar,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  CompanyMarketPulse,
  DomainTag,
  JobPosting,
  RoleTrack,
  SyncRunSummary,
} from "@/lib/types";
import {
  formatCountdown,
  formatExperienceBadge,
  formatRelativeTime,
  isPostedWithinHours,
} from "@/lib/format";
import { JobDetailDialog } from "./JobDetailDialog";
import { SourcesSettingsDialog } from "./SourcesSettingsDialog";
import { NewGradTimeline } from "./NewGradTimeline";
import {
  computeTimelineStatus,
  HIRING_TIMELINE_ENTRIES,
} from "@/lib/hiringTimeline";

export interface InitialDashboardPayload {
  lastSyncedAt: string | null;
  nextSyncAt: string | null;
  refreshIntervalHours: number;
  jobs: JobPosting[];
  lastSyncSummary: SyncRunSummary | null;
  aggregatorsEnabled: { adzuna: boolean; jsearch: boolean };
}

type RoleFilter = "all" | "full-time" | "internship";
type TrackFilter = "all" | RoleTrack;
type LevelFilter = "strict_grad" | "grad_early" | "all_levels";
type DegreeFilter = "all" | "EE" | "CSE";
type TimeWindowFilter = "all" | "24h" | "72h" | "7d" | "14d";
type SortOption = "newest" | "match" | "comp";
type DashboardTab = "feed" | "timeline";

const ALL_DOMAINS: DomainTag[] = [
  "LLM & GenAI",
  "Applied AI / ML",
  "AI Infrastructure & Systems",
  "Computer Vision & Robotics",
  "AI Silicon & Hardware (EE)",
  "Data Science & Research",
  "Quant & Algorithmic ML",
  "MLOps & Platform",
  "Backend & Distributed Systems",
  "Full-Stack & Product Eng",
  "Cloud, Infra & Platform",
  "Security & Systems Eng",
];

const TIER_COMP_RANK: Record<string, number> = {
  "Frontier AI": 6,
  "Quant / HFT": 5,
  "AI Silicon & EE": 4,
  "Big Tech & Cloud": 3,
  "High-Growth AI": 2,
  "India Unicorn": 1,
};

function trackLabel(track: RoleTrack): string {
  if (track === "ai-ml") return "AI / ML";
  if (track === "ee-hardware") return "EE / Silicon / Quant";
  return "SDE / Systems";
}

function matchesTimeWindow(job: JobPosting, window: TimeWindowFilter): boolean {
  if (window === "all") return true;
  if (window === "24h") return job.isNewSinceLastSync || isPostedWithinHours(job.postedAt, 24);
  if (window === "72h") return job.isNewSinceLastSync || isPostedWithinHours(job.postedAt, 72);
  if (window === "7d") return isPostedWithinHours(job.postedAt, 24 * 7);
  if (window === "14d") return isPostedWithinHours(job.postedAt, 24 * 14);
  return true;
}

export function RadarDashboard({ initial }: { initial: InitialDashboardPayload }) {
  const [jobs, setJobs] = useState<JobPosting[]>(initial.jobs);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(initial.lastSyncedAt);
  const [nextSyncAt, setNextSyncAt] = useState<string | null>(initial.nextSyncAt);
  const [refreshIntervalHours] = useState<number>(initial.refreshIntervalHours);
  const [summary, setSummary] = useState<SyncRunSummary | null>(initial.lastSyncSummary);
  const [aggregatorsEnabled, setAggregatorsEnabled] = useState(initial.aggregatorsEnabled);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Tab & Filters (default to Entry Level 0-1y for New Grads & M.Techs)
  const [activeTab, setActiveTab] = useState<DashboardTab>("feed");
  const [searchQuery, setSearchQuery] = useState("");
  const [trackFilter, setTrackFilter] = useState<TrackFilter>("all");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("strict_grad");
  const [degreeFilter, setDegreeFilter] = useState<DegreeFilter>("all");
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [timeWindow, setTimeWindow] = useState<TimeWindowFilter>("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  // Market Pulse panel controls
  const [pulseExpanded, setPulseExpanded] = useState(true);
  const [pulseShowAllCompanies, setPulseShowAllCompanies] = useState(false);

  // User local tracking (Saved & Applied)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());

  // Dialog states
  const [selectedJob, setSelectedJob] = useState<JobPosting | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem("aiml_radar_saved_v1");
      if (savedRaw) setSavedIds(new Set(JSON.parse(savedRaw)));
      const appliedRaw = localStorage.getItem("aiml_radar_applied_v1");
      if (appliedRaw) setAppliedIds(new Set(JSON.parse(appliedRaw)));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSave = useCallback((id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem("aiml_radar_saved_v1", JSON.stringify(Array.from(next)));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const toggleApplied = useCallback((id: string) => {
    setAppliedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem("aiml_radar_applied_v1", JSON.stringify(Array.from(next)));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const fetchLatestFromApi = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setJobs(data.jobs || []);
      setLastSyncedAt(data.lastSyncedAt || null);
      setNextSyncAt(data.nextSyncAt || null);
      setSummary(data.lastSyncSummary || null);
      if (data.aggregatorsEnabled) setAggregatorsEnabled(data.aggregatorsEnabled);
    } catch {
      // Silent background retry next interval
    }
  }, []);

  const handleManualSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const res = await fetch("/api/cron/refresh", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSyncNotice(data.error || "Sync failed — please try again.");
      } else {
        setJobs(data.jobs || []);
        setLastSyncedAt(data.lastSyncedAt || null);
        setNextSyncAt(data.nextSyncAt || null);
        setSummary(data.summary || null);
        setSyncNotice(
          data.cached
            ? "Already up to date (synced moments ago)."
            : `Synced ${data.totalJobs} live India AI/ML, SDE & EE roles across Tier-1 boards.`
        );
      }
    } catch {
      setSyncNotice("Network error while syncing live boards.");
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing]);

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (nextSyncAt && now >= Date.parse(nextSyncAt) + 5000) {
        void fetchLatestFromApi();
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [nextSyncAt, fetchLatestFromApi]);

  // Dynamic city & company facets
  const availableCities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const j of jobs) {
      for (const c of j.cities) {
        counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([city, count]) => ({ city, count }));
  }, [jobs]);

  // Live Market Pulse per company (sorted by latest newly released jobs)
  const companyPulses = useMemo<CompanyMarketPulse[]>(() => {
    const map = new Map<string, CompanyMarketPulse>();
    for (const j of jobs) {
      let entry = map.get(j.companySlug);
      if (!entry) {
        entry = {
          company: j.company,
          companySlug: j.companySlug,
          companyTier: j.companyTier,
          totalOpenings: 0,
          aiMlCount: 0,
          sdeCount: 0,
          eeCount: 0,
          internCount: 0,
          newIn24h: 0,
          newIn72h: 0,
          newIn7d: 0,
          latestPostedAt: j.postedAt,
          estimatedBaseLpa: j.estimatedBandLpa,
        };
        map.set(j.companySlug, entry);
      }
      entry.totalOpenings++;
      if (j.roleTrack === "ai-ml") entry.aiMlCount++;
      else if (j.roleTrack === "ee-hardware") entry.eeCount++;
      else entry.sdeCount++;
      if (j.roleType === "internship") entry.internCount++;
      if (j.isNewSinceLastSync || isPostedWithinHours(j.postedAt, 24)) entry.newIn24h++;
      if (j.isNewSinceLastSync || isPostedWithinHours(j.postedAt, 72)) entry.newIn72h++;
      if (isPostedWithinHours(j.postedAt, 24 * 7)) entry.newIn7d++;
      if (Date.parse(j.postedAt) > Date.parse(entry.latestPostedAt)) {
        entry.latestPostedAt = j.postedAt;
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.newIn72h !== a.newIn72h) return b.newIn72h - a.newIn72h;
      const tDiff = Date.parse(b.latestPostedAt) - Date.parse(a.latestPostedAt);
      if (tDiff !== 0) return tDiff;
      return b.totalOpenings - a.totalOpenings;
    });
  }, [jobs, nowTick]);

  const visibleCompanyPulses = useMemo(() => {
    const recent = companyPulses.filter((c) => c.newIn7d > 0);
    const list = pulseShowAllCompanies || recent.length === 0 ? companyPulses : recent;
    return pulseShowAllCompanies ? list : list.slice(0, 10);
  }, [companyPulses, pulseShowAllCompanies]);

  // Track & KPI metrics
  const metrics = useMemo(() => {
    const aiMl = jobs.filter((j) => j.roleTrack === "ai-ml").length;
    const sde = jobs.filter((j) => j.roleTrack === "sde").length;
    const ee = jobs.filter((j) => j.roleTrack === "ee-hardware").length;
    const gradEarly = jobs.filter(
      (j) =>
        j.experienceLevel === "new-grad" ||
        j.experienceLevel === "early-career" ||
        j.experienceLevel === "intern"
    ).length;
    const entryLevel = jobs.filter(
      (j) => j.experienceLevel === "new-grad" || j.experienceLevel === "intern"
    ).length;
    const internships = jobs.filter((j) => j.roleType === "internship").length;
    const fresh72h = jobs.filter(
      (j) => j.isNewSinceLastSync || isPostedWithinHours(j.postedAt, 72)
    ).length;
    const activeCompanies7d = companyPulses.filter((c) => c.newIn7d > 0).length;

    const currentMonth = new Date(nowTick).getMonth() + 1;
    const openTimelineCount = HIRING_TIMELINE_ENTRIES.filter((entry) => {
      const liveCount = entry.companySlug
        ? jobs.filter(
            (j) =>
              j.companySlug === entry.companySlug &&
              (j.experienceLevel === "new-grad" || j.experienceLevel === "intern")
          ).length
        : 0;
      const st = computeTimelineStatus(entry, currentMonth, liveCount);
      return st === "open_live_ats" || st === "open_window" || st === "upcoming_soon";
    }).length;

    return {
      total: jobs.length,
      aiMl,
      sde,
      ee,
      gradEarly,
      entryLevel,
      internships,
      fresh72h,
      activeCompanies: companyPulses.length,
      activeCompanies7d,
      openTimelineCount,
    };
  }, [jobs, companyPulses, nowTick]);

  // Filtered + Sorted jobs
  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = jobs.filter((job) => {
      if (trackFilter !== "all" && job.roleTrack !== trackFilter) return false;
      if (roleFilter !== "all" && job.roleType !== roleFilter) return false;

      if (levelFilter === "strict_grad") {
        if (job.experienceLevel !== "new-grad" && job.experienceLevel !== "intern") {
          return false;
        }
      } else if (levelFilter === "grad_early") {
        if (job.experienceLevel === "mid-level") return false;
      }

      if (degreeFilter === "EE") {
        if (job.degreeFit !== "EE" && job.degreeFit !== "CSE/EE") return false;
      } else if (degreeFilter === "CSE") {
        if (job.degreeFit !== "CSE" && job.degreeFit !== "CSE/EE") return false;
      }

      if (domainFilter !== "all" && !job.domains.includes(domainFilter as DomainTag)) {
        return false;
      }

      if (cityFilter !== "all" && !job.cities.includes(cityFilter)) {
        return false;
      }

      if (companyFilter !== "all" && job.companySlug !== companyFilter) {
        return false;
      }

      if (!matchesTimeWindow(job, timeWindow)) {
        return false;
      }

      if (savedOnly && !savedIds.has(job.id)) {
        return false;
      }

      if (q) {
        const haystack = `${job.title} ${job.company} ${job.location} ${job.companyTier} ${job.roleTrack} ${job.domains.join(" ")} ${job.skills.join(" ")} ${job.snippet}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "match") {
        return b.matchScore - a.matchScore || Date.parse(b.postedAt) - Date.parse(a.postedAt);
      }
      if (sortBy === "comp") {
        const compA = (a.salaryMinLpa || 0) * 10 + (TIER_COMP_RANK[a.companyTier] || 0);
        const compB = (b.salaryMinLpa || 0) * 10 + (TIER_COMP_RANK[b.companyTier] || 0);
        return compB - compA || Date.parse(b.postedAt) - Date.parse(a.postedAt);
      }
      return Date.parse(b.postedAt) - Date.parse(a.postedAt);
    });
  }, [
    jobs,
    searchQuery,
    trackFilter,
    roleFilter,
    levelFilter,
    degreeFilter,
    domainFilter,
    cityFilter,
    companyFilter,
    timeWindow,
    savedOnly,
    savedIds,
    sortBy,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    trackFilter !== "all" ||
    roleFilter !== "all" ||
    levelFilter !== "strict_grad" ||
    degreeFilter !== "all" ||
    domainFilter !== "all" ||
    cityFilter !== "all" ||
    companyFilter !== "all" ||
    timeWindow !== "all" ||
    savedOnly;

  const resetFilters = () => {
    setSearchQuery("");
    setTrackFilter("all");
    setRoleFilter("all");
    setLevelFilter("strict_grad");
    setDegreeFilter("all");
    setDomainFilter("all");
    setCityFilter("all");
    setCompanyFilter("all");
    setTimeWindow("all");
    setSavedOnly(false);
  };

  const selectedCompanyName =
    companyFilter !== "all"
      ? companyPulses.find((c) => c.companySlug === companyFilter)?.company || companyFilter
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Top Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-surface) 88%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--brand)",
                color: "#ffffff",
              }}
            >
              <Radar className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-base truncate">
                  India Grad Tech Radar
                </span>
                <span
                  className="hidden sm:inline-flex items-center text-[11px] font-semibold font-mono-code px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--comp-soft)",
                    color: "var(--comp)",
                  }}
                >
                  AI/ML · SDE · EE · &gt;20 LPA
                </span>
              </div>
              <p
                className="text-xs truncate"
                style={{ color: "var(--text-secondary)" }}
              >
                Live ATS market pulse · Auto-updates every {refreshIntervalHours}h
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="hidden md:flex items-center gap-2 text-xs font-mono-code px-3 py-1.5 rounded-lg border"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
              title={
                lastSyncedAt
                  ? `Last synced: ${new Date(lastSyncedAt).toLocaleString("en-IN")}`
                  : "Not yet synced"
              }
            >
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: "var(--comp)" }}
              />
              <span>Synced {formatRelativeTime(lastSyncedAt)}</span>
              <span style={{ color: "var(--border-strong)" }}>|</span>
              <span>Next in {formatCountdown(nextSyncAt)}</span>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sources &amp; Settings</span>
            </button>

            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: "var(--brand)" }}
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Sync Status Banner */}
        {syncNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-sm"
            style={{
              backgroundColor: "var(--comp-soft)",
              borderColor: "var(--border-subtle)",
              color: "var(--comp)",
            }}
          >
            <span className="font-medium">{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              aria-label="Dismiss status message"
              className="p-1 rounded hover:opacity-80 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Primary Navigation Tabs: Live Jobs Feed vs Annual New Grad Timeline */}
        <nav
          aria-label="Primary sections"
          className="flex flex-wrap items-center gap-2 border-b pb-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => setActiveTab("feed")}
            aria-current={activeTab === "feed" ? "page" : undefined}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer"
            style={{
              backgroundColor:
                activeTab === "feed" ? "var(--brand)" : "var(--bg-surface)",
              borderColor:
                activeTab === "feed" ? "var(--brand)" : "var(--border-subtle)",
              color: activeTab === "feed" ? "#ffffff" : "var(--text-primary)",
            }}
          >
            <Radar className="w-4 h-4" aria-hidden="true" />
            <span>Live Jobs Feed</span>
            <span
              className="text-[11px] font-mono-code px-2 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  activeTab === "feed" ? "rgb(255 255 255 / 0.2)" : "var(--bg-subtle)",
                color: activeTab === "feed" ? "#ffffff" : "var(--text-secondary)",
              }}
            >
              {metrics.entryLevel} Entry · {metrics.total} Total
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("timeline")}
            aria-current={activeTab === "timeline" ? "page" : undefined}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer"
            style={{
              backgroundColor:
                activeTab === "timeline" ? "var(--brand)" : "var(--bg-surface)",
              borderColor:
                activeTab === "timeline" ? "var(--brand)" : "var(--border-subtle)",
              color: activeTab === "timeline" ? "#ffffff" : "var(--text-primary)",
            }}
          >
            <Calendar className="w-4 h-4" aria-hidden="true" />
            <span>Annual New Grad Timeline</span>
            <span
              className="text-[11px] font-mono-code px-2 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  activeTab === "timeline" ? "rgb(255 255 255 / 0.2)" : "var(--comp-soft)",
                color: activeTab === "timeline" ? "#ffffff" : "var(--comp)",
              }}
            >
              {metrics.openTimelineCount} Open / Upcoming
            </span>
          </button>
        </nav>

        {activeTab === "timeline" ? (
          <NewGradTimeline
            jobs={jobs}
            onSelectCompanyInFeed={(slug) => {
              setCompanyFilter(slug);
              setLevelFilter("strict_grad");
              setActiveTab("feed");
            }}
          />
        ) : (
          <>
        {/* Hero Summary & Quick Track + KPI Strip */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Live India AI/ML, SDE &amp; EE Graduate Market
              </h1>
              <p
                className="text-sm mt-1 max-w-2xl"
                style={{ color: "var(--text-secondary)" }}
              >
                Tracking{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  54 live Tier-1 career boards
                </strong>{" "}
                for newly released{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  AI/ML, SDE/Systems, Hardware/EE &amp; Internships
                </strong>{" "}
                at <strong style={{ color: "var(--comp)" }}>&gt;₹20 LPA fixed base</strong>.
              </p>
            </div>
            <div
              className="flex md:hidden items-center gap-2 text-xs font-mono-code"
              style={{ color: "var(--text-muted)" }}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Synced {formatRelativeTime(lastSyncedAt)} · Next in {formatCountdown(nextSyncAt)}
              </span>
            </div>
          </div>

          {/* Primary Role Track Switcher */}
          <div
            className="grid grid-cols-2 lg:grid-cols-5 gap-3"
            role="group"
            aria-label="Filter by role track or freshness"
          >
            <button
              type="button"
              onClick={() => {
                setTrackFilter("all");
                setTimeWindow("all");
                setSavedOnly(false);
              }}
              aria-pressed={trackFilter === "all" && timeWindow === "all" && !savedOnly}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  trackFilter === "all" && timeWindow === "all" && !savedOnly
                    ? "var(--brand-soft)"
                    : "var(--bg-surface)",
                borderColor:
                  trackFilter === "all" && timeWindow === "all" && !savedOnly
                    ? "var(--brand)"
                    : "var(--border-subtle)",
              }}
            >
              <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                All &gt;20 LPA Roles
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">{metrics.total}</div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                {metrics.entryLevel} Entry (0–1y) · {metrics.internships} Interns
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setTrackFilter(trackFilter === "ai-ml" ? "all" : "ai-ml");
                setSavedOnly(false);
              }}
              aria-pressed={trackFilter === "ai-ml"}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  trackFilter === "ai-ml" ? "var(--brand-soft)" : "var(--bg-surface)",
                borderColor:
                  trackFilter === "ai-ml" ? "var(--brand)" : "var(--border-subtle)",
              }}
            >
              <div
                className="text-xs font-medium flex items-center gap-1"
                style={{ color: "var(--text-secondary)" }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--brand)" }} aria-hidden="true" />
                AI / ML &amp; Research
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">{metrics.aiMl}</div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                LLM, Applied AI, ML, Data Sci
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setTrackFilter(trackFilter === "sde" ? "all" : "sde");
                setSavedOnly(false);
              }}
              aria-pressed={trackFilter === "sde"}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  trackFilter === "sde" ? "var(--comp-soft)" : "var(--bg-surface)",
                borderColor:
                  trackFilter === "sde" ? "var(--comp)" : "var(--border-subtle)",
              }}
            >
              <div
                className="text-xs font-medium flex items-center gap-1"
                style={{ color: "var(--text-secondary)" }}
              >
                <Code2 className="w-3.5 h-3.5" style={{ color: "var(--comp)" }} aria-hidden="true" />
                SDE &amp; Systems
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">{metrics.sde}</div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                Backend, Full-Stack, Infra
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setTrackFilter(trackFilter === "ee-hardware" ? "all" : "ee-hardware");
                setSavedOnly(false);
              }}
              aria-pressed={trackFilter === "ee-hardware"}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  trackFilter === "ee-hardware" ? "var(--ee-soft)" : "var(--bg-surface)",
                borderColor:
                  trackFilter === "ee-hardware" ? "var(--ee)" : "var(--border-subtle)",
              }}
            >
              <div
                className="text-xs font-medium flex items-center gap-1"
                style={{ color: "var(--text-secondary)" }}
              >
                <Cpu className="w-3.5 h-3.5" style={{ color: "var(--ee)" }} aria-hidden="true" />
                EE / Silicon / Quant
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">{metrics.ee}</div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                GPU, RTL, Compilers, HFT
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setTimeWindow(timeWindow === "72h" ? "all" : "72h");
                setSavedOnly(false);
              }}
              aria-pressed={timeWindow === "72h"}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer col-span-2 lg:col-span-1"
              style={{
                backgroundColor:
                  timeWindow === "72h" ? "var(--amber-soft)" : "var(--bg-surface)",
                borderColor:
                  timeWindow === "72h" ? "var(--amber)" : "var(--border-subtle)",
              }}
            >
              <div
                className="text-xs font-medium flex items-center gap-1"
                style={{ color: "var(--text-secondary)" }}
              >
                <Flame className="w-3.5 h-3.5" style={{ color: "var(--amber)" }} aria-hidden="true" />
                New in Last 72h
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">{metrics.fresh72h}</div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                Across {metrics.activeCompanies7d} companies (7d)
              </div>
            </button>
          </div>
        </section>

        {/* Live Market Pulse — Companies Actively Releasing Jobs */}
        <section
          aria-label="Companies actively releasing new jobs"
          className="rounded-2xl border overflow-hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b"
            style={{ borderColor: pulseExpanded ? "var(--border-subtle)" : "transparent" }}
          >
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: "var(--comp)" }} aria-hidden="true" />
              <h2 className="text-sm font-bold tracking-tight">
                Market Pulse — Companies Releasing Jobs
              </h2>
              <span
                className="text-[11px] font-mono-code px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                {metrics.activeCompanies} hiring now
              </span>
            </div>

            <div className="flex items-center gap-2">
              {pulseExpanded && (
                <button
                  type="button"
                  onClick={() => setPulseShowAllCompanies((v) => !v)}
                  className="text-xs font-medium px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {pulseShowAllCompanies
                    ? "Show Recently Active (7d)"
                    : `Show All ${companyPulses.length} Companies`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPulseExpanded((v) => !v)}
                aria-expanded={pulseExpanded}
                className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg cursor-pointer"
                style={{ color: "var(--text-secondary)" }}
              >
                {pulseExpanded ? (
                  <>
                    Hide <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Show <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          {pulseExpanded && (
            <div className="p-3.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {visibleCompanyPulses.map((c) => {
                const isSelected = companyFilter === c.companySlug;
                return (
                  <button
                    key={c.companySlug}
                    type="button"
                    onClick={() => {
                      setCompanyFilter(isSelected ? "all" : c.companySlug);
                      if (!isSelected) {
                        setLevelFilter("all_levels");
                      }
                    }}
                    aria-pressed={isSelected}
                    className="text-left p-2.5 rounded-xl border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected
                        ? "var(--brand-soft)"
                        : "var(--bg-canvas)",
                      borderColor: isSelected
                        ? "var(--brand)"
                        : "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate" style={{ color: "var(--text-primary)" }}>
                        {c.company}
                      </span>
                      <span
                        className="text-[11px] font-mono-code font-semibold px-1.5 py-0.5 rounded shrink-0"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {c.totalOpenings}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 mt-1.5 text-[11px]">
                      {c.newIn72h > 0 ? (
                        <span
                          className="font-semibold inline-flex items-center gap-0.5"
                          style={{ color: "var(--amber)" }}
                        >
                          <Flame className="w-3 h-3" aria-hidden="true" />
                          {c.newIn72h} new (72h)
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-muted)" }}>
                          {formatRelativeTime(c.latestPostedAt)}
                        </span>
                      )}
                      <span className="font-mono-code text-[10px]" style={{ color: "var(--text-muted)" }}>
                        {[
                          c.aiMlCount > 0 ? `${c.aiMlCount}AI` : "",
                          c.sdeCount > 0 ? `${c.sdeCount}SDE` : "",
                          c.eeCount > 0 ? `${c.eeCount}EE` : "",
                        ]
                          .filter(Boolean)
                          .join("·")}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Filter & Search Bar */}
        <section
          aria-label="Filter job listings"
          className="p-4 rounded-2xl border space-y-3"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-col md:flex-row gap-3">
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
                placeholder="Search title, company, stack (SDE, Backend, PyTorch, Go, C++, CUDA, Stripe, OpenAI...)"
                aria-label="Search jobs by title, company, or skill"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                aria-label="Filter by company"
                className="px-3 py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All Companies ({companyPulses.length})</option>
                {companyPulses.map((c) => (
                  <option key={c.companySlug} value={c.companySlug}>
                    {c.company} ({c.totalOpenings})
                  </option>
                ))}
              </select>

              <select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                aria-label="Filter by domain"
                className="px-3 py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All Domains</option>
                {ALL_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                aria-label="Filter by Indian city"
                className="px-3 py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All India Cities</option>
                {availableCities.map(({ city, count }) => (
                  <option key={city} value={city}>
                    {city} ({count})
                  </option>
                ))}
              </select>

              <select
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value as TimeWindowFilter)}
                aria-label="Filter by posting freshness"
                className="px-3 py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Posted: Any Time</option>
                <option value="24h">Posted: Last 24h</option>
                <option value="72h">Posted: Last 3 Days</option>
                <option value="7d">Posted: Last 7 Days</option>
                <option value="14d">Posted: Last 14 Days</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort jobs"
                className="px-3 py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="newest">Sort: Newest Released</option>
                <option value="match">Sort: Best Grad Fit</option>
                <option value="comp">Sort: Highest Comp Tier</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {/* Experience Level */}
              <div
                className="inline-flex rounded-lg p-0.5 border"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
                role="group"
                aria-label="Experience level"
              >
                {(
                  [
                    { id: "strict_grad", label: "Entry Level (0–1y)" },
                    { id: "grad_early", label: "Early Career (0–3y)" },
                    { id: "all_levels", label: "All incl. Mid/Sr (≤5y)" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLevelFilter(item.id)}
                    aria-pressed={levelFilter === item.id}
                    className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor:
                        levelFilter === item.id ? "var(--bg-surface)" : "transparent",
                      color:
                        levelFilter === item.id
                          ? "var(--text-primary)"
                          : "var(--text-secondary)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Role Type */}
              <div
                className="inline-flex rounded-lg p-0.5 border"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
                role="group"
                aria-label="Role type"
              >
                {(
                  [
                    { id: "all", label: "All Types" },
                    { id: "full-time", label: "Full-Time" },
                    { id: "internship", label: "Internships" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRoleFilter(item.id)}
                    aria-pressed={roleFilter === item.id}
                    className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor:
                        roleFilter === item.id ? "var(--bg-surface)" : "transparent",
                      color:
                        roleFilter === item.id
                          ? "var(--text-primary)"
                          : "var(--text-secondary)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Degree Track */}
              <div
                className="inline-flex rounded-lg p-0.5 border"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
                role="group"
                aria-label="Degree track"
              >
                {(
                  [
                    { id: "all", label: "CSE + EE" },
                    { id: "EE", label: "EE Fit" },
                    { id: "CSE", label: "CSE Fit" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDegreeFilter(item.id)}
                    aria-pressed={degreeFilter === item.id}
                    className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor:
                        degreeFilter === item.id ? "var(--bg-surface)" : "transparent",
                      color:
                        degreeFilter === item.id
                          ? "var(--text-primary)"
                          : "var(--text-secondary)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                aria-pressed={savedOnly}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: savedOnly ? "var(--brand-soft)" : "var(--bg-surface)",
                  borderColor: savedOnly ? "var(--brand)" : "var(--border-subtle)",
                  color: savedOnly ? "var(--brand)" : "var(--text-secondary)",
                }}
              >
                <Bookmark
                  className="w-3.5 h-3.5"
                  fill={savedOnly ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                Saved ({savedIds.size})
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  style={{ color: "var(--brand)" }}
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Results Count Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 text-xs px-1"
          style={{ color: "var(--text-secondary)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Showing{" "}
              <strong style={{ color: "var(--text-primary)" }}>{filteredJobs.length}</strong>{" "}
              {filteredJobs.length === 1 ? "role" : "roles"}
              {selectedCompanyName && (
                <>
                  {" "}
                  at{" "}
                  <span
                    className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: "var(--brand-soft)",
                      color: "var(--brand)",
                    }}
                  >
                    <Building2 className="w-3 h-3" aria-hidden="true" />
                    {selectedCompanyName}
                    <button
                      type="button"
                      onClick={() => setCompanyFilter("all")}
                      aria-label={`Clear ${selectedCompanyName} filter`}
                      className="ml-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                </>
              )}
              {levelFilter === "strict_grad" && metrics.gradEarly > filteredJobs.length && (
                <>
                  {" "}
                  ·{" "}
                  <button
                    type="button"
                    onClick={() => setLevelFilter("grad_early")}
                    className="underline cursor-pointer"
                    style={{ color: "var(--brand)" }}
                  >
                    Expand to Early Career (0–3y) · {metrics.gradEarly} roles
                  </button>
                </>
              )}
              {levelFilter === "grad_early" && jobs.length > filteredJobs.length && (
                <>
                  {" "}
                  ·{" "}
                  <button
                    type="button"
                    onClick={() => setLevelFilter("all_levels")}
                    className="underline cursor-pointer"
                    style={{ color: "var(--brand)" }}
                  >
                    Show all {jobs.length} incl. Mid/Sr (≤5y)
                  </button>
                </>
              )}
            </span>
          </div>
          <span className="font-mono-code">Applied tracked: {appliedIds.size}</span>
        </div>

        {/* Job Cards Feed */}
        {filteredJobs.length === 0 ? (
          <div
            className="text-center py-16 px-6 rounded-2xl border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <Sparkles
              className="w-8 h-8 mx-auto mb-3 opacity-60"
              style={{ color: "var(--brand)" }}
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold">No Entry Level (0–1y) roles match these exact filters right now</h2>
            <p
              className="text-sm mt-1 max-w-md mx-auto"
              style={{ color: "var(--text-secondary)" }}
            >
              Try expanding to &ldquo;Early Career (0–3y)&rdquo;, checking the &ldquo;Annual New Grad Timeline&rdquo; tab for upcoming company drives, or resetting filters.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg text-sm font-medium border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-strong)",
                }}
              >
                Reset to Entry Level
              </button>
              <button
                type="button"
                onClick={() => setLevelFilter("grad_early")}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: "var(--brand)" }}
              >
                Expand to Early Career (0–3y)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("timeline")}
                className="px-4 py-2 rounded-lg text-sm font-medium border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-strong)",
                }}
              >
                View Hiring Timeline
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredJobs.map((job) => {
              const isFresh =
                job.isNewSinceLastSync || isPostedWithinHours(job.postedAt, 72);
              const isSaved = savedIds.has(job.id);
              const isApplied = appliedIds.has(job.id);

              return (
                <article
                  key={job.id}
                  className="group p-4 sm:p-5 rounded-2xl border transition-all hover:shadow-sm"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: isApplied ? "var(--comp)" : "var(--border-subtle)",
                  }}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left Content */}
                    <div className="min-w-0 flex-1 space-y-2">
                      {/* Top Meta Row */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setCompanyFilter(job.companySlug)}
                          className="font-bold text-sm hover:underline cursor-pointer"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {job.company}
                        </button>
                        <span
                          className="px-2 py-0.5 rounded-full font-medium text-[11px]"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {job.companyTier}
                        </span>

                        <span
                          className="px-2 py-0.5 rounded-full font-semibold text-[11px]"
                          style={{
                            backgroundColor:
                              job.roleTrack === "ai-ml"
                                ? "var(--brand-soft)"
                                : job.roleTrack === "ee-hardware"
                                  ? "var(--ee-soft)"
                                  : "var(--comp-soft)",
                            color:
                              job.roleTrack === "ai-ml"
                                ? "var(--brand)"
                                : job.roleTrack === "ee-hardware"
                                  ? "var(--ee)"
                                  : "var(--comp)",
                          }}
                        >
                          {trackLabel(job.roleTrack)}
                        </span>

                        {isFresh && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold text-[11px]"
                            style={{
                              backgroundColor: "var(--amber-soft)",
                              color: "var(--amber)",
                            }}
                          >
                            <Flame className="w-3 h-3" aria-hidden="true" />
                            Fresh
                          </span>
                        )}

                        {job.roleType === "internship" && (
                          <span
                            className="px-2 py-0.5 rounded-full font-semibold text-[11px]"
                            style={{
                              backgroundColor: "var(--brand-soft)",
                              color: "var(--brand)",
                            }}
                          >
                            INTERNSHIP
                          </span>
                        )}

                        {isApplied && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold text-[11px]"
                            style={{
                              backgroundColor: "var(--comp-soft)",
                              color: "var(--comp)",
                            }}
                          >
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Applied
                          </span>
                        )}

                        <span
                          className="ml-auto sm:ml-1 font-mono-code text-[11px] inline-flex items-center gap-1"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatRelativeTime(job.postedAt)}
                        </span>
                      </div>

                      {/* Job Title */}
                      <h2 className="text-base sm:text-lg font-bold tracking-tight leading-snug">
                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          className="text-left hover:underline cursor-pointer"
                        >
                          {job.title}
                        </button>
                      </h2>

                      {/* Key Badges Row */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="inline-flex items-center gap-1 font-semibold font-mono-code px-2.5 py-1 rounded-lg"
                          style={{
                            backgroundColor: "var(--comp-soft)",
                            color: "var(--comp)",
                          }}
                        >
                          <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                          {job.estimatedBandLpa}
                        </span>

                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                          {job.location}
                        </span>

                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                          {formatExperienceBadge(
                            job.experienceLevel,
                            job.minYearsExp,
                            job.maxYearsExp
                          )}
                        </span>

                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold"
                          style={{
                            backgroundColor: "var(--ee-soft)",
                            color: "var(--ee)",
                          }}
                        >
                          <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                          {job.degreeFit}
                        </span>

                        {job.mastersFriendly && (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium"
                            style={{
                              backgroundColor: "var(--brand-soft)",
                              color: "var(--brand)",
                            }}
                          >
                            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                            MS / Grad Fit
                          </span>
                        )}
                      </div>

                      {/* Snippet */}
                      <p
                        className="text-sm line-clamp-2 leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {job.snippet}
                      </p>

                      {/* Domains & Skills */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {job.domains.map((domain) => (
                          <span
                            key={domain}
                            className="text-[11px] font-medium px-2 py-0.5 rounded border"
                            style={{
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }}
                          >
                            {domain}
                          </span>
                        ))}
                        {job.skills.slice(0, 4).map((skill) => (
                          <span
                            key={skill}
                            className="text-[11px] font-mono-code px-2 py-0.5 rounded"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Right Action Column */}
                    <div
                      className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSave(job.id)}
                          aria-label={
                            isSaved
                              ? `Remove ${job.title} from saved`
                              : `Save ${job.title}`
                          }
                          aria-pressed={isSaved}
                          className="p-2 rounded-lg border transition-colors cursor-pointer"
                          style={{
                            backgroundColor: isSaved
                              ? "var(--brand-soft)"
                              : "var(--bg-canvas)",
                            borderColor: isSaved
                              ? "var(--brand)"
                              : "var(--border-subtle)",
                            color: isSaved
                              ? "var(--brand)"
                              : "var(--text-secondary)",
                          }}
                        >
                          <Bookmark
                            className="w-4 h-4"
                            fill={isSaved ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          className="px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-strong)",
                            color: "var(--text-primary)",
                          }}
                        >
                          Details
                        </button>
                      </div>

                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90"
                        style={{ backgroundColor: "var(--brand)" }}
                      >
                        Apply Direct
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>

                      <span
                        className="hidden lg:inline-block font-mono-code text-[11px] mt-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Fit {job.matchScore}/100 · {job.source}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
          </>
        )}
      </main>

      <footer
        className="border-t mt-12 py-6 text-xs"
        style={{
          borderColor: "var(--border-subtle)",
          color: "var(--text-muted)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            India Grad Tech Radar · Live ATS market monitor across 54 Tier-1 boards (Greenhouse, Ashby, Lever) + optional Adzuna/JSearch.
          </p>
          <p className="font-mono-code">
            Auto-refresh: every {refreshIntervalHours} hours
          </p>
        </div>
      </footer>

      {/* Native <dialog> Modals */}
      <JobDetailDialog
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        isSaved={selectedJob ? savedIds.has(selectedJob.id) : false}
        isApplied={selectedJob ? appliedIds.has(selectedJob.id) : false}
        onToggleSave={toggleSave}
        onToggleApplied={toggleApplied}
      />

      <SourcesSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        summary={summary}
        refreshIntervalHours={refreshIntervalHours}
        lastSyncedAt={lastSyncedAt}
        aggregatorsEnabled={aggregatorsEnabled}
        onManualSync={handleManualSync}
        isSyncing={isSyncing}
      />
    </div>
  );
}
