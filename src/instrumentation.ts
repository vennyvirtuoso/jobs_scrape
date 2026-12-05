/**
 * Next.js Server Instrumentation Hook:
 * Automatically starts a 4-hour background refresh scheduler when running locally
 * or on a persistent Node.js host (non-serverless). On Vercel, `vercel.json` Cron
 * invokes `/api/cron/refresh` every 4 hours instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL) return;

  const globalScheduler = globalThis as unknown as {
    __aimlFourHourSchedulerStarted?: boolean;
  };
  if (globalScheduler.__aimlFourHourSchedulerStarted) return;
  globalScheduler.__aimlFourHourSchedulerStarted = true;

  const { getRefreshIntervalHours, isStoreStale, readStore } = await import(
    "@/lib/store"
  );
  const { syncAllJobs } = await import("@/lib/scrapers");

  const intervalHours = getRefreshIntervalHours();
  const intervalMs = intervalHours * 60 * 60 * 1000;

  // Trigger initial background sync if local store is missing or older than 4 hours
  readStore()
    .then((store) => {
      if (isStoreStale(store)) {
        console.log("[scheduler] Cache stale or empty — running initial India AI/ML sync...");
        return syncAllJobs();
      }
    })
    .catch((err) => console.error("[scheduler] Initial sync error:", err));

  const timer = setInterval(() => {
    console.log(`[scheduler] Running scheduled ${intervalHours}h India AI/ML job refresh...`);
    syncAllJobs()
      .then((s) =>
        console.log(
          `[scheduler] Refresh complete: ${s.jobs.length} live jobs (${s.lastSyncSummary?.newJobsCount ?? 0} new)`
        )
      )
      .catch((err) => console.error("[scheduler] Scheduled sync error:", err));
  }, intervalMs);

  // Do not prevent graceful process exit
  if (typeof timer.unref === "function") {
    timer.unref();
  }
}
