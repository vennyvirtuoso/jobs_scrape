export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return "—";
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function formatCountdown(targetIso: string | null | undefined): string {
  if (!targetIso) return "Scheduled";
  const target = Date.parse(targetIso);
  if (Number.isNaN(target)) return "Scheduled";
  const remainingMs = target - Date.now();
  if (remainingMs <= 0) return "Due now";
  const totalMins = Math.ceil(remainingMs / 60_000);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function isPostedWithinHours(isoDate: string, hours: number): boolean {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= hours * 60 * 60 * 1000;
}

export function formatExperienceBadge(
  level: string,
  minYears: number | null,
  maxYears: number | null
): string {
  if (level === "intern") return "Internship / Co-op";
  if (level === "new-grad") {
    if (minYears !== null && maxYears !== null) return `Entry Level (${minYears}–${maxYears}y)`;
    if (minYears !== null) return `Entry Level (${minYears}y+)`;
    return "Entry Level (0–1y)";
  }
  if (level === "early-career") {
    if (minYears !== null && maxYears !== null) return `Early Career (${minYears}–${maxYears}y)`;
    if (minYears !== null) return `Early Career (${minYears}+y)`;
    return "Early Career (1–3y)";
  }
  if (minYears !== null && maxYears !== null) return `Mid / Sr (${minYears}–${maxYears}y)`;
  if (minYears !== null) return `Mid / Sr (${minYears}+y)`;
  return "Mid / Senior";
}
