"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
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
  X,
} from "lucide-react";
import type {
  DomainTag,
  JobPosting,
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

export interface InitialDashboardPayload {
  lastSyncedAt: string | null;
  nextSyncAt: string | null;
  refreshIntervalHours: number;
  jobs: JobPosting[];
  lastSyncSummary: SyncRunSummary | null;
  aggregatorsEnabled: { adzuna: boolean; jsearch: boolean };
}

type RoleFilter = "all" | "full-time" | "internship";
type LevelFilter = "grad_early" | "strict_grad" | "all_levels";
type DegreeFilter = "all" | "EE" | "CSE";
type SortOption = "newest" | "match" | "comp";

const ALL_DOMAINS: DomainTag[] = [
  "LLM & GenAI",
  "Applied AI / ML",
  "AI Infrastructure & Systems",
  "Computer Vision & Robotics",
  "AI Silicon & Hardware (EE)",
  "Data Science & Research",
  "Quant & Algorithmic ML",
  "MLOps & Platform",
];

const TIER_COMP_RANK: Record<string, number> = {
  "Frontier AI": 6,
  "Quant / HFT": 5,
  "AI Silicon & EE": 4,
  "Big Tech & Cloud": 3,
  "High-Growth AI": 2,
  "India Unicorn": 1,
};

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

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("grad_early");
  const [degreeFilter, setDegreeFilter] = useState<DegreeFilter>("all");
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [freshOnly, setFreshOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  // User local tracking (Saved & Applied)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());

  // Dialog states
  const [selectedJob, setSelectedJob] = useState<JobPosting | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Hydrate saved & applied from localStorage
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
            : `Synced ${data.totalJobs} live India AI/ML roles across Tier-1 boards.`
        );
      }
    } catch {
      setSyncNotice("Network error while syncing live boards.");
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing]);

  // Tick countdown every 30s and auto-pull fresh data when 4-hour cycle expires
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

  // Available cities derived dynamically from live jobs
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

  // KPI metrics
  const metrics = useMemo(() => {
    const gradEarly = jobs.filter(
      (j) =>
        j.experienceLevel === "new-grad" ||
        j.experienceLevel === "early-career" ||
        j.experienceLevel === "intern"
    ).length;
    const internships = jobs.filter((j) => j.roleType === "internship").length;
    const eeFit = jobs.filter(
      (j) => j.degreeFit === "EE" || j.degreeFit === "CSE/EE"
    ).length;
    const fresh72h = jobs.filter(
      (j) => j.isNewSinceLastSync || isPostedWithinHours(j.postedAt, 72)
    ).length;
    return { total: jobs.length, gradEarly, internships, eeFit, fresh72h };
  }, [jobs, nowTick]);

  // Filtered + Sorted jobs
  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = jobs.filter((job) => {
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

      if (freshOnly && !job.isNewSinceLastSync && !isPostedWithinHours(job.postedAt, 72)) {
        return false;
      }

      if (savedOnly && !savedIds.has(job.id)) {
        return false;
      }

      if (q) {
        const haystack = `${job.title} ${job.company} ${job.location} ${job.companyTier} ${job.domains.join(" ")} ${job.skills.join(" ")} ${job.snippet}`.toLowerCase();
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
    roleFilter,
    levelFilter,
    degreeFilter,
    domainFilter,
    cityFilter,
    freshOnly,
    savedOnly,
    savedIds,
    sortBy,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    roleFilter !== "all" ||
    levelFilter !== "grad_early" ||
    degreeFilter !== "all" ||
    domainFilter !== "all" ||
    cityFilter !== "all" ||
    freshOnly ||
    savedOnly;

  const resetFilters = () => {
    setSearchQuery("");
    setRoleFilter("all");
    setLevelFilter("grad_early");
    setDegreeFilter("all");
    setDomainFilter("all");
    setCityFilter("all");
    setFreshOnly(false);
    setSavedOnly(false);
  };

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
                  AI/ML Grad Radar
                </span>
                <span
                  className="hidden sm:inline-flex items-center text-[11px] font-semibold font-mono-code px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--comp-soft)",
                    color: "var(--comp)",
                  }}
                >
                  INDIA · &gt;20 LPA
                </span>
              </div>
              <p
                className="text-xs truncate"
                style={{ color: "var(--text-secondary)" }}
              >
                MS (CSE / EE) &amp; New Grad · Auto-updates every {refreshIntervalHours}h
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
              title={lastSyncedAt ? `Last synced: ${new Date(lastSyncedAt).toLocaleString("en-IN")}` : "Not yet synced"}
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

        {/* Hero Summary & Quick KPI Strip */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Live India AI/ML Graduate &amp; Masters Roles
              </h1>
              <p
                className="text-sm mt-1 max-w-2xl"
                style={{ color: "var(--text-secondary)" }}
              >
                Direct career-page feed across 48 verified Frontier AI, Silicon/EE, Quant, and Big Tech boards in India — filtered for{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  CSE &amp; EE Masters / New Grads + Research Internships
                </strong>{" "}
                at <strong style={{ color: "var(--comp)" }}>&gt;₹20 LPA fixed base</strong>.
              </p>
            </div>
            <div className="flex md:hidden items-center gap-2 text-xs font-mono-code" style={{ color: "var(--text-muted)" }}>
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Synced {formatRelativeTime(lastSyncedAt)} · Next in {formatCountdown(nextSyncAt)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <button
              type="button"
              onClick={() => {
                setLevelFilter("grad_early");
                setRoleFilter("all");
                setFreshOnly(false);
                setSavedOnly(false);
              }}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  levelFilter === "grad_early" && roleFilter === "all" && !freshOnly && !savedOnly
                    ? "var(--brand-soft)"
                    : "var(--bg-surface)",
                borderColor:
                  levelFilter === "grad_early" && roleFilter === "all" && !freshOnly && !savedOnly
                    ? "var(--brand)"
                    : "var(--border-subtle)",
              }}
            >
              <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                Grad &amp; Early Career
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">
                {metrics.gradEarly}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                0–3y MS / New Grad
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoleFilter(roleFilter === "internship" ? "all" : "internship");
                setLevelFilter("all_levels");
                setSavedOnly(false);
              }}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  roleFilter === "internship" ? "var(--brand-soft)" : "var(--bg-surface)",
                borderColor:
                  roleFilter === "internship" ? "var(--brand)" : "var(--border-subtle)",
              }}
            >
              <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                AI/ML Internships
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">
                {metrics.internships}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                Research &amp; Co-ops
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDegreeFilter(degreeFilter === "EE" ? "all" : "EE");
                setSavedOnly(false);
              }}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  degreeFilter === "EE" ? "var(--ee-soft)" : "var(--bg-surface)",
                borderColor:
                  degreeFilter === "EE" ? "var(--ee)" : "var(--border-subtle)",
              }}
            >
              <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                EE / Silicon / Systems
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">
                {metrics.eeFit}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                CUDA, RTL, Robotics, Quant
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setFreshOnly((v) => !v);
                setSavedOnly(false);
              }}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor: freshOnly ? "var(--amber-soft)" : "var(--bg-surface)",
                borderColor: freshOnly ? "var(--amber)" : "var(--border-subtle)",
              }}
            >
              <div className="text-xs font-medium flex items-center gap-1" style={{ color: "var(--text-secondary)" }}>
                <Flame className="w-3.5 h-3.5" style={{ color: "var(--amber)" }} aria-hidden="true" />
                Fresh (&lt;72h)
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">
                {metrics.fresh72h}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                Newly posted / spotted
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setLevelFilter("all_levels");
                setRoleFilter("all");
                setFreshOnly(false);
                setSavedOnly(false);
              }}
              className="text-left p-3.5 rounded-xl border transition-colors cursor-pointer col-span-2 sm:col-span-1"
              style={{
                backgroundColor:
                  levelFilter === "all_levels" && roleFilter === "all" && !freshOnly && !savedOnly
                    ? "var(--comp-soft)"
                    : "var(--bg-surface)",
                borderColor:
                  levelFilter === "all_levels" && roleFilter === "all" && !freshOnly && !savedOnly
                    ? "var(--comp)"
                    : "var(--border-subtle)",
              }}
            >
              <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                All &gt;20 LPA Tracked
              </div>
              <div className="text-2xl font-bold font-mono-code mt-1">
                {metrics.total}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                Incl. Mid/Sr (≤5y)
              </div>
            </button>
          </div>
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
                placeholder="Search title, company, skill (PyTorch, CUDA, LLM, Quant, Sarvam, OpenAI...)"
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
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                aria-label="Filter by AI/ML domain"
                className="px-3 py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All AI/ML Domains</option>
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
                <option value="newest">Sort: Newest Posted</option>
                <option value="match">Sort: Best Masters Fit</option>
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
                    { id: "grad_early", label: "Grad & Early (0–3y)" },
                    { id: "strict_grad", label: "New Grad & Interns" },
                    { id: "all_levels", label: "Include Mid/Sr (≤5y)" },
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1" style={{ color: "var(--text-secondary)" }}>
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Showing <strong style={{ color: "var(--text-primary)" }}>{filteredJobs.length}</strong>{" "}
              {filteredJobs.length === 1 ? "role" : "roles"} matching your criteria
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
          <span className="font-mono-code">
            Applied tracked: {appliedIds.size}
          </span>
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
            <h2 className="text-base font-semibold">No roles match these exact filters right now</h2>
            <p className="text-sm mt-1 max-w-md mx-auto" style={{ color: "var(--text-secondary)" }}>
              Try switching to &ldquo;Include Mid/Sr (≤5y)&rdquo; or clearing a domain/city filter. New postings are fetched automatically every {refreshIntervalHours} hours.
            </p>
            <div className="flex items-center justify-center gap-2 mt-4">
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg text-sm font-medium border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-strong)",
                }}
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => setLevelFilter("all_levels")}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: "var(--brand)" }}
              >
                Show All {jobs.length} Roles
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
                    borderColor: isApplied
                      ? "var(--comp)"
                      : "var(--border-subtle)",
                  }}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left Content */}
                    <div className="min-w-0 flex-1 space-y-2">
                      {/* Top Meta Row */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                          {job.company}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full font-medium text-[11px]"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {job.companyTier}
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
                            MS / Research Fit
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
                    <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0" style={{ borderColor: "var(--border-subtle)" }}>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSave(job.id)}
                          aria-label={isSaved ? `Remove ${job.title} from saved` : `Save ${job.title}`}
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
            AI/ML Grad Radar (India) · Direct live ATS ingestion across Greenhouse, Ashby &amp; Lever + optional Adzuna/JSearch aggregators.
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
