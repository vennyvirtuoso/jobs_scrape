import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { syncAllJobs } from "@/lib/scrapers";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MANUAL_COOLDOWN_MS = 20_000;

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const authHeader = request.headers.get("authorization");
  return authHeader === `Bearer ${secret}`;
}

/**
 * GET /api/cron/refresh — Invoked automatically every 4 hours by Vercel Cron (`vercel.json`).
 */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const store = await syncAllJobs();
    return NextResponse.json({
      ok: true,
      trigger: "cron",
      lastSyncedAt: store.lastSyncedAt,
      nextSyncAt: store.nextSyncAt,
      totalJobs: store.jobs.length,
      summary: store.lastSyncSummary,
    });
  } catch (err) {
    console.error("[cron/refresh] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/cron/refresh — Invoked by the "Sync Now" button in the UI.
 */
export async function POST() {
  try {
    const existing = await readStore();
    if (existing.lastSyncedAt) {
      const ageMs = Date.now() - Date.parse(existing.lastSyncedAt);
      if (ageMs < MANUAL_COOLDOWN_MS && existing.jobs.length > 0) {
        return NextResponse.json({
          ok: true,
          cached: true,
          message: "Recently synced moments ago",
          lastSyncedAt: existing.lastSyncedAt,
          nextSyncAt: existing.nextSyncAt,
          totalJobs: existing.jobs.length,
          jobs: existing.jobs,
          summary: existing.lastSyncSummary,
        });
      }
    }

    const store = await syncAllJobs();
    return NextResponse.json({
      ok: true,
      cached: false,
      lastSyncedAt: store.lastSyncedAt,
      nextSyncAt: store.nextSyncAt,
      totalJobs: store.jobs.length,
      jobs: store.jobs,
      summary: store.lastSyncSummary,
    });
  } catch (err) {
    console.error("[manual/refresh] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
