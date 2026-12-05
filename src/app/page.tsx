import { isStoreStale, readStore } from "@/lib/store";
import { syncAllJobs } from "@/lib/scrapers";
import { RadarDashboard } from "@/components/RadarDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let store = await readStore();

  // Ensure first load or schema upgrade has fresh live jobs immediately
  if (store.jobs.length === 0 || (store.version || 0) < 3) {
    try {
      store = await syncAllJobs();
    } catch (err) {
      console.error("[HomePage] Initial sync failed:", err);
    }
  } else if (isStoreStale(store)) {
    void syncAllJobs().catch((err) =>
      console.error("[HomePage] Background refresh failed:", err)
    );
  }

  return (
    <RadarDashboard
      initial={{
        lastSyncedAt: store.lastSyncedAt,
        nextSyncAt: store.nextSyncAt,
        refreshIntervalHours: store.refreshIntervalHours,
        jobs: store.jobs,
        lastSyncSummary: store.lastSyncSummary,
        aggregatorsEnabled: {
          adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
          jsearch: Boolean(process.env.JSEARCH_RAPIDAPI_KEY),
        },
      }}
    />
  );
}
