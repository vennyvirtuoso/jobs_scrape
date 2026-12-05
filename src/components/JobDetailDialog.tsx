"use client";

import { useEffect, useId, useRef } from "react";
import {
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  GraduationCap,
  IndianRupee,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import type { JobPosting } from "@/lib/types";
import { formatExperienceBadge, formatRelativeTime } from "@/lib/format";

interface JobDetailDialogProps {
  job: JobPosting | null;
  onClose: () => void;
  isSaved: boolean;
  isApplied: boolean;
  onToggleSave: (id: string) => void;
  onToggleApplied: (id: string) => void;
}

export function JobDetailDialog({
  job,
  onClose,
  isSaved,
  isApplied,
  onToggleSave,
  onToggleApplied,
}: JobDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (job && !dialog.open) {
      dialog.showModal();
    } else if (!job && dialog.open) {
      dialog.close();
    }
  }, [job]);

  // Fallback for browsers without native closedby="any" (Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === "undefined") return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="radar-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {job && (
        <>
          <div
            className="flex items-start justify-between gap-4 px-6 py-5 border-b"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--brand-soft)",
                    color: "var(--brand)",
                  }}
                >
                  <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {job.company} · {job.companyTier}
                </span>
                <span
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <Briefcase className="w-3 h-3" aria-hidden="true" />
                  {formatExperienceBadge(
                    job.experienceLevel,
                    job.minYearsExp,
                    job.maxYearsExp
                  )}
                </span>
                <span
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--ee-soft)",
                    color: "var(--ee)",
                  }}
                >
                  <Cpu className="w-3 h-3" aria-hidden="true" />
                  {job.roleTrack === "ai-ml"
                    ? "AI / ML"
                    : job.roleTrack === "ee-hardware"
                      ? "EE / Silicon / Quant"
                      : "SDE / Systems"}{" "}
                  · {job.degreeFit}
                </span>
              </div>

              <h1
                id={titleId}
                className="text-xl font-bold tracking-tight leading-snug"
              >
                {job.title}
              </h1>

              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  {job.location}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  Posted {formatRelativeTime(job.postedAt)}
                </span>
                <span className="font-mono-code text-xs uppercase opacity-80">
                  Source: {job.source}
                </span>
              </div>
            </div>

            <form method="dialog">
              <button
                type="submit"
                aria-label="Close job details"
                className="p-2 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="overflow-y-auto px-6 py-5 space-y-5">
            {/* Compensation & Fit Banner */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl border"
              style={{
                backgroundColor: "var(--comp-soft)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div>
                <div
                  className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: "var(--comp)" }}
                >
                  <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                  {job.compStatus === "verified_20plus"
                    ? "Verified Stated Comp (≥20 LPA)"
                    : job.compStatus === "intern_tier1"
                      ? "Tier-1 Internship Stipend Band"
                      : "Tier-1 India Base Benchmark (>20 LPA)"}
                </div>
                <div
                  className="text-base font-bold font-mono-code mt-1"
                  style={{ color: "var(--text-primary)" }}
                >
                  {job.estimatedBandLpa}
                </div>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {job.compStatus === "verified_20plus"
                    ? "Explicitly stated in the job listing or API feed."
                    : "Most India ATS boards omit INR figures; estimated from verified Tier-1 MS/New-Grad bands."}
                </p>
              </div>

              <div className="sm:border-l sm:pl-4" style={{ borderColor: "var(--border-subtle)" }}>
                <div
                  className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: "var(--brand)" }}
                >
                  <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                  Masters (CSE / EE) Relevance
                </div>
                <div className="text-base font-bold font-mono-code mt-1">
                  {job.matchScore} / 100 Match Score
                </div>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {job.mastersFriendly
                    ? "Strong signal for MS / M.Tech / Research graduate backgrounds."
                    : "Accessible technical AI/ML role in your target domain."}
                </p>
              </div>
            </div>

            {/* Summary */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>
                Role Snapshot
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {job.snippet}
              </p>
            </div>

            {/* Domains & Skills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>
                  Matched Domains
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {job.domains.map((d) => (
                    <span
                      key={d}
                      className="text-xs font-medium px-2.5 py-1 rounded-md border"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>
                  Detected Stack & Keywords
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {job.skills.length > 0 ? (
                    job.skills.map((skill) => (
                      <span
                        key={skill}
                        className="text-xs font-mono-code px-2.5 py-1 rounded-md"
                        style={{
                          backgroundColor: "var(--brand-soft)",
                          color: "var(--brand)",
                        }}
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      Open full JD on company ATS for complete stack details
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Discovery Metadata */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 text-xs pt-3 border-t font-mono-code"
              style={{
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              <span>
                First spotted by Radar: {new Date(job.firstSeenAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              </span>
              {job.department && <span>Team: {job.department}</span>}
            </div>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-subtle)",
            }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleSave(job.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSaved ? "var(--brand-soft)" : "var(--bg-surface)",
                  borderColor: isSaved ? "var(--brand)" : "var(--border-strong)",
                  color: isSaved ? "var(--brand)" : "var(--text-primary)",
                }}
              >
                <Bookmark
                  className="w-4 h-4"
                  fill={isSaved ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                {isSaved ? "Saved" : "Save"}
              </button>

              <button
                type="button"
                onClick={() => onToggleApplied(job.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer"
                style={{
                  backgroundColor: isApplied ? "var(--comp-soft)" : "var(--bg-surface)",
                  borderColor: isApplied ? "var(--comp)" : "var(--border-strong)",
                  color: isApplied ? "var(--comp)" : "var(--text-primary)",
                }}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {isApplied ? "Applied" : "Mark Applied"}
              </button>
            </div>

            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              autoFocus
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--brand)" }}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Apply Directly on {job.company}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </>
      )}
    </dialog>
  );
}
