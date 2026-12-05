import { syncAllJobs } from "../src/lib/scrapers";

async function main() {
  console.log("Running live India AI/ML + SDE + EE (>20 LPA) job sync...");
  const store = await syncAllJobs();
  const s = store.lastSyncSummary!;
  console.log(`\nSync finished in ${(s.durationMs / 1000).toFixed(1)}s`);
  console.log(
    `Total matched jobs: ${s.totalJobs} (AI/ML: ${s.aiMlCount}, SDE: ${s.sdeCount}, EE/Quant: ${s.eeCount} | Full-time: ${s.fullTimeCount}, Internships: ${s.internshipCount})`
  );
  console.log("\nSources:");
  for (const src of s.sources) {
    console.log(
      `  - ${src.source}: ${src.status} | boards ${src.boardsSucceeded}/${src.boardsChecked} | matched ${src.matchedJobs} (${src.durationMs}ms)${src.note ? ` [${src.note}]` : ""}`
    );
  }
  console.log("\nSample top 15 newest matched jobs:");
  for (const j of store.jobs.slice(0, 15)) {
    console.log(
      `  [${j.roleTrack} | ${j.experienceLevel} | ${j.estimatedBandLpa}] ${j.company} — ${j.title} (${j.location})`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
