import { NextResponse } from "next/server";
import { isStoreStale, readStore } from "@/lib/store";
import { syncAllJobs } from "@/lib/scrapers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const force = url.searchParams.get("refresh") === "1";

  let store = await readStore();

  // Cold start, empty cache, or schema upgrade: run immediate live sync
  if (force || store.jobs.length === 0 || (store.version || 0) < 4) {
    store = await syncAllJobs();
  } else if (isStoreStale(store)) {
    // Stale (>4 hours old): return cached jobs immediately and refresh in background
    void syncAllJobs().catch((err) =>
      console.error("[api/jobs] background refresh failed:", err)
    );
  }

  return NextResponse.json(
    {
      lastSyncedAt: store.lastSyncedAt,
      nextSyncAt: store.nextSyncAt,
      refreshIntervalHours: store.refreshIntervalHours,
      totalJobs: store.jobs.length,
      jobs: store.jobs,
      lastSyncSummary: store.lastSyncSummary,
      history: store.history,
      aggregatorsEnabled: {
        adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
        jsearch: Boolean(process.env.JSEARCH_RAPIDAPI_KEY),
      },
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    }
  );
}
