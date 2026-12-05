import { CURATED_COMPANIES } from "./companies";
import { classifyAndFilterJob, type RawJobInput } from "./classifier";
import {
  getRefreshIntervalHours,
  getSyncInFlight,
  readStore,
  setSyncInFlight,
  writeStore,
} from "./store";
import type {
  CompanyBoardConfig,
  JobPosting,
  JobsStoreData,
  SourceSyncHealth,
} from "./types";

const REQUEST_TIMEOUT_MS = 10000;

async function fetchJsonWithTimeout<T>(
  url: string,
  headers?: Record<string, string>
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "IndiaAIMLGradRadar/1.0 (+https://github.com)",
        Accept: "application/json",
        ...headers,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runPool<T, R>(
  items: T[],
  workerFn: (item: T) => Promise<R>,
  concurrency: number
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await workerFn(items[idx]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return results;
}

// ── Greenhouse Adapter ───────────────────────────────────────────────────────
interface GreenhouseResponse {
  jobs?: Array<{
    id: number | string;
    title?: string;
    absolute_url?: string;
    updated_at?: string;
    first_published?: string;
    location?: { name?: string };
    offices?: Array<{ name?: string; location?: string }>;
    departments?: Array<{ name?: string }>;
    content?: string;
  }>;
}

async function fetchGreenhouseBoard(
  cfg: CompanyBoardConfig
): Promise<{ ok: boolean; rawJobs: RawJobInput[] }> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${cfg.slug}/jobs?content=true`;
  const data = await fetchJsonWithTimeout<GreenhouseResponse>(url);
  if (!data || !Array.isArray(data.jobs)) {
    return { ok: false, rawJobs: [] };
  }

  const rawJobs: RawJobInput[] = data.jobs.map((j) => {
    const officeLocs = (j.offices || [])
      .flatMap((o) => [o.name, o.location])
      .filter((x): x is string => Boolean(x));

    return {
      externalId: String(j.id),
      title: j.title || "",
      company: cfg.name,
      companySlug: cfg.slug,
      companyConfig: cfg,
      location: j.location?.name || "",
      allLocations: officeLocs,
      descriptionHtml: j.content || "",
      department: j.departments?.[0]?.name || null,
      url: j.absolute_url || `https://boards.greenhouse.io/${cfg.slug}/jobs/${j.id}`,
      source: "greenhouse",
      postedAt: j.first_published || j.updated_at || new Date().toISOString(),
    };
  });

  return { ok: true, rawJobs };
}

// ── Ashby Adapter ────────────────────────────────────────────────────────────
interface AshbyResponse {
  jobs?: Array<{
    id: string;
    title?: string;
    location?: string;
    secondaryLocations?: Array<{ location?: string }>;
    department?: string;
    team?: string;
    publishedAt?: string;
    jobUrl?: string;
    applyUrl?: string;
    descriptionPlain?: string;
    descriptionHtml?: string;
  }>;
}

async function fetchAshbyBoard(
  cfg: CompanyBoardConfig
): Promise<{ ok: boolean; rawJobs: RawJobInput[] }> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${cfg.slug}`;
  const data = await fetchJsonWithTimeout<AshbyResponse>(url);
  if (!data || !Array.isArray(data.jobs)) {
    return { ok: false, rawJobs: [] };
  }

  const rawJobs: RawJobInput[] = data.jobs.map((j) => ({
    externalId: String(j.id),
    title: j.title || "",
    company: cfg.name,
    companySlug: cfg.slug,
    companyConfig: cfg,
    location: j.location || "",
    allLocations: (j.secondaryLocations || [])
      .map((s) => s.location)
      .filter((x): x is string => Boolean(x)),
    descriptionPlain: j.descriptionPlain || "",
    descriptionHtml: j.descriptionHtml || "",
    department: j.department || j.team || null,
    url: j.jobUrl || j.applyUrl || `https://jobs.ashbyhq.com/${cfg.slug}/${j.id}`,
    source: "ashby",
    postedAt: j.publishedAt || new Date().toISOString(),
  }));

  return { ok: true, rawJobs };
}

// ── Lever Adapter ────────────────────────────────────────────────────────────
interface LeverPosting {
  id: string;
  text?: string;
  createdAt?: number;
  hostedUrl?: string;
  descriptionPlain?: string;
  additionalPlain?: string;
  categories?: {
    location?: string;
    allLocations?: string[];
    team?: string;
    department?: string;
  };
}

async function fetchLeverBoard(
  cfg: CompanyBoardConfig
): Promise<{ ok: boolean; rawJobs: RawJobInput[] }> {
  const url = `https://api.lever.co/v0/postings/${cfg.slug}?mode=json`;
  const data = await fetchJsonWithTimeout<LeverPosting[]>(url);
  if (!Array.isArray(data)) {
    return { ok: false, rawJobs: [] };
  }

  const rawJobs: RawJobInput[] = data.map((j) => ({
    externalId: String(j.id),
    title: j.text || "",
    company: cfg.name,
    companySlug: cfg.slug,
    companyConfig: cfg,
    location: j.categories?.location || "",
    allLocations: j.categories?.allLocations || [],
    descriptionPlain: `${j.descriptionPlain || ""} ${j.additionalPlain || ""}`.trim(),
    department: j.categories?.team || j.categories?.department || null,
    url: j.hostedUrl || `https://jobs.lever.co/${cfg.slug}/${j.id}`,
    source: "lever",
    postedAt: j.createdAt
      ? new Date(j.createdAt).toISOString()
      : new Date().toISOString(),
  }));

  return { ok: true, rawJobs };
}

// ── Optional Aggregator #1: Adzuna India ─────────────────────────────────────
interface AdzunaResponse {
  results?: Array<{
    id: string;
    title?: string;
    company?: { display_name?: string };
    location?: { display_name?: string; area?: string[] };
    description?: string;
    redirect_url?: string;
    created?: string;
    salary_min?: number;
    salary_max?: number;
  }>;
}

async function fetchAdzunaIndia(): Promise<{
  health: SourceSyncHealth;
  rawJobs: RawJobInput[];
}> {
  const start = Date.now();
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;

  if (!appId || !appKey) {
    return {
      health: {
        source: "Adzuna India (Optional API)",
        boardsChecked: 0,
        boardsSucceeded: 0,
        rawIndiaJobs: 0,
        matchedJobs: 0,
        durationMs: 0,
        status: "skipped",
        note: "Set ADZUNA_APP_ID & ADZUNA_APP_KEY in .env.local to enable",
      },
      rawJobs: [],
    };
  }

  const queries = [
    "software engineer fresher",
    "machine learning engineer fresher",
    "new grad software engineer",
    "ai ml intern",
    "software engineer intern",
  ];

  const rawJobs: RawJobInput[] = [];
  let succeeded = 0;

  for (const q of queries) {
    const params = new URLSearchParams({
      app_id: appId,
      app_key: appKey,
      results_per_page: "25",
      what: q,
      sort_by: "date",
      max_days_old: "14",
    });
    if (!q.includes("intern")) {
      params.set("salary_min", "2000000");
    }
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?${params.toString()}`;
    const data = await fetchJsonWithTimeout<AdzunaResponse>(url);
    if (data && Array.isArray(data.results)) {
      succeeded++;
      for (const item of data.results) {
        const companyName = item.company?.display_name || "Unknown";
        rawJobs.push({
          externalId: String(item.id),
          title: item.title || "",
          company: companyName,
          companySlug: companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          location: item.location?.display_name || "India",
          allLocations: item.location?.area || [],
          descriptionPlain: item.description || "",
          url: item.redirect_url || "",
          source: "adzuna",
          postedAt: item.created || new Date().toISOString(),
          salaryMinInr: item.salary_min || null,
          salaryMaxInr: item.salary_max || null,
        });
      }
    }
  }

  return {
    health: {
      source: "Adzuna India (Optional API)",
      boardsChecked: queries.length,
      boardsSucceeded: succeeded,
      rawIndiaJobs: rawJobs.length,
      matchedJobs: 0,
      durationMs: Date.now() - start,
      status: succeeded > 0 ? "ok" : "error",
    },
    rawJobs,
  };
}

// ── Optional Aggregator #2: JSearch (RapidAPI) ───────────────────────────────
interface JSearchResponse {
  data?: Array<{
    job_id: string;
    job_title?: string;
    employer_name?: string;
    job_city?: string;
    job_state?: string;
    job_country?: string;
    job_is_remote?: boolean;
    job_description?: string;
    job_apply_link?: string;
    job_posted_at_datetime_utc?: string;
    job_min_salary?: number | null;
    job_max_salary?: number | null;
    job_salary_currency?: string | null;
  }>;
}

async function fetchJSearchIndia(): Promise<{
  health: SourceSyncHealth;
  rawJobs: RawJobInput[];
}> {
  const start = Date.now();
  const apiKey = process.env.JSEARCH_RAPIDAPI_KEY;

  if (!apiKey) {
    return {
      health: {
        source: "JSearch LinkedIn/Indeed (Optional API)",
        boardsChecked: 0,
        boardsSucceeded: 0,
        rawIndiaJobs: 0,
        matchedJobs: 0,
        durationMs: 0,
        status: "skipped",
        note: "Set JSEARCH_RAPIDAPI_KEY in .env.local to enable",
      },
      rawJobs: [],
    };
  }

  const queries = [
    "software engineer fresher 0-1 years India",
    "machine learning new grad India",
    "ai ml software engineer intern India",
  ];
  const rawJobs: RawJobInput[] = [];
  let succeeded = 0;

  for (const q of queries) {
    const params = new URLSearchParams({
      query: q,
      page: "1",
      num_pages: "1",
      date_posted: "week",
      country: "in",
    });
    const url = `https://jsearch.p.rapidapi.com/search?${params.toString()}`;
    const data = await fetchJsonWithTimeout<JSearchResponse>(url, {
      "X-RapidAPI-Key": apiKey,
      "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
    });
    if (data && Array.isArray(data.data)) {
      succeeded++;
      for (const item of data.data) {
        const companyName = item.employer_name || "Unknown";
        const locParts = [
          item.job_city,
          item.job_state,
          item.job_country || "India",
          item.job_is_remote ? "Remote India" : "",
        ].filter(Boolean);
        const isInr = !item.job_salary_currency || item.job_salary_currency === "INR";
        rawJobs.push({
          externalId: String(item.job_id),
          title: item.job_title || "",
          company: companyName,
          companySlug: companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          location: locParts.join(", "),
          descriptionPlain: item.job_description || "",
          url: item.job_apply_link || "",
          source: "jsearch",
          postedAt: item.job_posted_at_datetime_utc || new Date().toISOString(),
          salaryMinInr: isInr ? item.job_min_salary || null : null,
          salaryMaxInr: isInr ? item.job_max_salary || null : null,
        });
      }
    }
  }

  return {
    health: {
      source: "JSearch LinkedIn/Indeed (Optional API)",
      boardsChecked: queries.length,
      boardsSucceeded: succeeded,
      rawIndiaJobs: rawJobs.length,
      matchedJobs: 0,
      durationMs: Date.now() - start,
      status: succeeded > 0 ? "ok" : "error",
    },
    rawJobs,
  };
}

function deduplicateJobs(jobs: JobPosting[]): JobPosting[] {
  const byKey = new Map<string, JobPosting>();

  for (const job of jobs) {
    const normTitle = job.title
      .toLowerCase()
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const primaryCity = (job.cities[0] || "india").toLowerCase();
    const dedupKey = `${job.companySlug}::${normTitle}::${primaryCity}`;

    const existing = byKey.get(dedupKey);
    if (!existing) {
      byKey.set(dedupKey, job);
      continue;
    }

    // Keep the one with verified salary or newer postedAt
    const keepNew =
      (job.compStatus === "verified_20plus" && existing.compStatus !== "verified_20plus") ||
      Date.parse(job.postedAt) > Date.parse(existing.postedAt);
    if (keepNew) {
      // Preserve earliest firstSeenAt so we don't lose discovery timestamp
      const earliestFirstSeen =
        Date.parse(existing.firstSeenAt) < Date.parse(job.firstSeenAt)
          ? existing.firstSeenAt
          : job.firstSeenAt;
      byKey.set(dedupKey, {
        ...job,
        firstSeenAt: earliestFirstSeen,
        isNewSinceLastSync: job.isNewSinceLastSync && existing.isNewSinceLastSync,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const timeDiff = Date.parse(b.postedAt) - Date.parse(a.postedAt);
    if (timeDiff !== 0) return timeDiff;
    return b.matchScore - a.matchScore;
  });
}

/**
 * Executes a full hybrid sync across all verified ATS boards + enabled aggregator APIs.
 * Coalesces concurrent calls so simultaneous requests share a single scrape run.
 */
export async function syncAllJobs(): Promise<JobsStoreData> {
  const inFlight = getSyncInFlight();
  if (inFlight) return inFlight;

  const promise = (async () => {
    const startedAt = new Date();
    const prevStore = await readStore();
    const existingFirstSeenMap = new Map<string, string>();
    for (const j of prevStore.jobs) {
      existingFirstSeenMap.set(j.id, j.firstSeenAt);
    }

    const ghBoards = CURATED_COMPANIES.filter((c) => c.ats === "greenhouse");
    const ashbyBoards = CURATED_COMPANIES.filter((c) => c.ats === "ashby");
    const leverBoards = CURATED_COMPANIES.filter((c) => c.ats === "lever");

    const [ghRes, ashbyRes, leverRes, adzunaRes, jsearchRes] = await Promise.all([
      (async () => {
        const t0 = Date.now();
        const rows = await runPool(ghBoards, fetchGreenhouseBoard, 10);
        return { rows, durationMs: Date.now() - t0 };
      })(),
      (async () => {
        const t0 = Date.now();
        const rows = await runPool(ashbyBoards, fetchAshbyBoard, 8);
        return { rows, durationMs: Date.now() - t0 };
      })(),
      (async () => {
        const t0 = Date.now();
        const rows = await runPool(leverBoards, fetchLeverBoard, 5);
        return { rows, durationMs: Date.now() - t0 };
      })(),
      fetchAdzunaIndia(),
      fetchJSearchIndia(),
    ]);

    const allMatched: JobPosting[] = [];

    function processSourceBatch(
      label: string,
      boardsChecked: number,
      rows: Array<{ ok: boolean; rawJobs: RawJobInput[] }>,
      durationMs: number
    ): SourceSyncHealth {
      let boardsSucceeded = 0;
      let rawCount = 0;
      let matchedCount = 0;

      for (const r of rows) {
        if (r.ok) boardsSucceeded++;
        rawCount += r.rawJobs.length;
        for (const raw of r.rawJobs) {
          const id = `${raw.source}:${raw.companySlug}:${raw.externalId}`;
          const job = classifyAndFilterJob(raw, existingFirstSeenMap.get(id));
          if (job) {
            matchedCount++;
            allMatched.push(job);
          }
        }
      }

      return {
        source: label,
        boardsChecked,
        boardsSucceeded,
        rawIndiaJobs: rawCount,
        matchedJobs: matchedCount,
        durationMs,
        status:
          boardsSucceeded === boardsChecked
            ? "ok"
            : boardsSucceeded > 0
              ? "partial"
              : "error",
      };
    }

    const ghHealth = processSourceBatch(
      "Greenhouse Direct ATS",
      ghBoards.length,
      ghRes.rows,
      ghRes.durationMs
    );
    const ashbyHealth = processSourceBatch(
      "Ashby Direct ATS",
      ashbyBoards.length,
      ashbyRes.rows,
      ashbyRes.durationMs
    );
    const leverHealth = processSourceBatch(
      "Lever Direct ATS",
      leverBoards.length,
      leverRes.rows,
      leverRes.durationMs
    );

    // Process optional aggregators
    for (const raw of adzunaRes.rawJobs) {
      const id = `${raw.source}:${raw.companySlug}:${raw.externalId}`;
      const job = classifyAndFilterJob(raw, existingFirstSeenMap.get(id));
      if (job) {
        adzunaRes.health.matchedJobs++;
        allMatched.push(job);
      }
    }
    for (const raw of jsearchRes.rawJobs) {
      const id = `${raw.source}:${raw.companySlug}:${raw.externalId}`;
      const job = classifyAndFilterJob(raw, existingFirstSeenMap.get(id));
      if (job) {
        jsearchRes.health.matchedJobs++;
        allMatched.push(job);
      }
    }

    const deduped = deduplicateJobs(allMatched);
    const completedAt = new Date();
    const intervalHours = getRefreshIntervalHours();
    const nextSyncAt = new Date(
      completedAt.getTime() + intervalHours * 60 * 60 * 1000
    ).toISOString();

    const hadPreviousData = prevStore.jobs.length > 0;
    const newJobsCount = hadPreviousData
      ? deduped.filter((j) => j.isNewSinceLastSync).length
      : deduped.length;

    const fullTimeCount = deduped.filter((j) => j.roleType === "full-time").length;
    const internshipCount = deduped.filter((j) => j.roleType === "internship").length;
    const aiMlCount = deduped.filter((j) => j.roleTrack === "ai-ml").length;
    const sdeCount = deduped.filter((j) => j.roleTrack === "sde").length;
    const eeCount = deduped.filter((j) => j.roleTrack === "ee-hardware").length;

    const nextStore: JobsStoreData = {
      version: 4,
      lastSyncedAt: completedAt.toISOString(),
      nextSyncAt,
      refreshIntervalHours: intervalHours,
      jobs: deduped,
      lastSyncSummary: {
        startedAt: startedAt.toISOString(),
        completedAt: completedAt.toISOString(),
        durationMs: completedAt.getTime() - startedAt.getTime(),
        totalJobs: deduped.length,
        newJobsCount,
        fullTimeCount,
        internshipCount,
        aiMlCount,
        sdeCount,
        eeCount,
        sources: [ghHealth, ashbyHealth, leverHealth, adzunaRes.health, jsearchRes.health],
      },
      history: [
        {
          syncedAt: completedAt.toISOString(),
          totalJobs: deduped.length,
          newJobsCount,
        },
        ...(prevStore.history || []),
      ].slice(0, 24),
    };

    await writeStore(nextStore);
    return nextStore;
  })().finally(() => {
    setSyncInFlight(null);
  });

  setSyncInFlight(promise);
  return promise;
}
