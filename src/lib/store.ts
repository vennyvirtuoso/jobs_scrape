import fs from "node:fs/promises";
import path from "node:path";
import type { JobsStoreData } from "./types";

const STORE_KEY = "aiml_grad_radar_india_v2";
const CURRENT_STORE_VERSION = 2;

const DEFAULT_REFRESH_HOURS = Math.max(
  1,
  Number(process.env.REFRESH_INTERVAL_HOURS || "4") || 4
);

function createEmptyStore(): JobsStoreData {
  return {
    version: CURRENT_STORE_VERSION,
    lastSyncedAt: null,
    nextSyncAt: null,
    refreshIntervalHours: DEFAULT_REFRESH_HOURS,
    jobs: [],
    lastSyncSummary: null,
    history: [],
  };
}

// Keep a hot in-memory copy across requests in the same Node/serverless isolate
const globalForStore = globalThis as unknown as {
  __aimlJobsStoreCache?: JobsStoreData;
  __aimlSyncInFlight?: Promise<JobsStoreData> | null;
};

function getLocalFilePath(): string {
  // Vercel serverless filesystem is read-only outside /tmp
  if (process.env.VERCEL) {
    return "/tmp/aiml-grad-radar-store.json";
  }
  return path.join(process.cwd(), "data", "jobs-store.json");
}

function hasUpstash(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

async function readUpstash(): Promise<JobsStoreData | null> {
  if (!hasUpstash()) return null;
  try {
    const res = await fetch(
      `${process.env.UPSTASH_REDIS_REST_URL}/get/${STORE_KEY}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
        },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { result?: string | null };
    if (!body.result) return null;
    return JSON.parse(body.result) as JobsStoreData;
  } catch {
    return null;
  }
}

async function writeUpstash(data: JobsStoreData): Promise<void> {
  if (!hasUpstash()) return;
  try {
    await fetch(`${process.env.UPSTASH_REDIS_REST_URL}/set/${STORE_KEY}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(JSON.stringify(data)),
    });
  } catch (err) {
    console.error("[store] Failed writing to Upstash:", err);
  }
}

export async function readStore(): Promise<JobsStoreData> {
  if (globalForStore.__aimlJobsStoreCache) {
    return globalForStore.__aimlJobsStoreCache;
  }

  const fromRedis = await readUpstash();
  if (fromRedis) {
    globalForStore.__aimlJobsStoreCache = fromRedis;
    return fromRedis;
  }

  try {
    const filePath = getLocalFilePath();
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as JobsStoreData;
    globalForStore.__aimlJobsStoreCache = parsed;
    return parsed;
  } catch {
    return createEmptyStore();
  }
}

export async function writeStore(data: JobsStoreData): Promise<void> {
  globalForStore.__aimlJobsStoreCache = data;

  if (hasUpstash()) {
    await writeUpstash(data);
  }

  try {
    const filePath = getLocalFilePath();
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.warn("[store] Local file write skipped/failed:", err);
  }
}

export function isStoreStale(store: JobsStoreData): boolean {
  if (!store.lastSyncedAt || store.jobs.length === 0 || (store.version || 0) < CURRENT_STORE_VERSION) {
    return true;
  }
  const ageMs = Date.now() - Date.parse(store.lastSyncedAt);
  const maxAgeMs = (store.refreshIntervalHours || DEFAULT_REFRESH_HOURS) * 60 * 60 * 1000;
  return Number.isNaN(ageMs) || ageMs >= maxAgeMs;
}

export function getSyncInFlight(): Promise<JobsStoreData> | null {
  return globalForStore.__aimlSyncInFlight || null;
}

export function setSyncInFlight(p: Promise<JobsStoreData> | null): void {
  globalForStore.__aimlSyncInFlight = p;
}

export function getRefreshIntervalHours(): number {
  return DEFAULT_REFRESH_HOURS;
}
