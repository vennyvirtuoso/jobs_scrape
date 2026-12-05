export type SourceType =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "smartrecruiters"
  | "adzuna"
  | "jsearch";

export type CompanyTier =
  | "Frontier AI"
  | "AI Silicon & EE"
  | "Quant / HFT"
  | "Big Tech & Cloud"
  | "High-Growth AI"
  | "India Unicorn";

export type RoleType = "full-time" | "internship";

export type RoleTrack = "ai-ml" | "sde" | "ee-hardware";

export type ExperienceLevel = "new-grad" | "early-career" | "intern" | "mid-level";

export type DegreeFit = "CSE" | "EE" | "CSE/EE";

export type DomainTag =
  | "LLM & GenAI"
  | "Applied AI / ML"
  | "AI Infrastructure & Systems"
  | "Computer Vision & Robotics"
  | "AI Silicon & Hardware (EE)"
  | "Data Science & Research"
  | "Quant & Algorithmic ML"
  | "MLOps & Platform"
  | "Backend & Distributed Systems"
  | "Full-Stack & Product Eng"
  | "Cloud, Infra & Platform"
  | "Security & Systems Eng";

export type CompStatus =
  | "verified_20plus"
  | "tier1_est_20plus"
  | "intern_tier1";

export interface CompanyBoardConfig {
  name: string;
  slug: string;
  ats: "greenhouse" | "lever" | "ashby" | "smartrecruiters";
  tier: CompanyTier;
  /** Estimated India fixed base band for MS / New Grad AI/ML & SDE roles in LPA */
  estimatedBaseLpa: string;
  /** Estimated monthly internship stipend band in INR */
  estimatedStipend: string;
  /** Typical minimum base in LPA for MS/New Grad roles in India */
  minEstimatedBaseLpa: number;
  /** Primary relevance for EE/Hardware vs CSE */
  eeStrong?: boolean;
}

export interface JobPosting {
  id: string;
  title: string;
  company: string;
  companySlug: string;
  companyTier: CompanyTier;
  location: string;
  cities: string[];
  isRemoteIndia: boolean;
  roleType: RoleType;
  roleTrack: RoleTrack;
  experienceLevel: ExperienceLevel;
  minYearsExp: number | null;
  maxYearsExp: number | null;
  degreeFit: DegreeFit;
  mastersFriendly: boolean;
  domains: DomainTag[];
  compStatus: CompStatus;
  salaryMinLpa: number | null;
  salaryMaxLpa: number | null;
  salaryRaw: string | null;
  estimatedBandLpa: string;
  url: string;
  source: SourceType;
  department: string | null;
  postedAt: string;
  firstSeenAt: string;
  isNewSinceLastSync: boolean;
  snippet: string;
  skills: string[];
  matchScore: number;
}

export interface CompanyMarketPulse {
  company: string;
  companySlug: string;
  companyTier: CompanyTier;
  totalOpenings: number;
  aiMlCount: number;
  sdeCount: number;
  eeCount: number;
  internCount: number;
  newIn24h: number;
  newIn72h: number;
  newIn7d: number;
  latestPostedAt: string;
  estimatedBaseLpa: string;
}

export interface SourceSyncHealth {
  source: string;
  boardsChecked: number;
  boardsSucceeded: number;
  rawIndiaJobs: number;
  matchedJobs: number;
  durationMs: number;
  status: "ok" | "partial" | "skipped" | "error";
  note?: string;
}

export interface SyncRunSummary {
  startedAt: string;
  completedAt: string;
  durationMs: number;
  totalJobs: number;
  newJobsCount: number;
  fullTimeCount: number;
  internshipCount: number;
  aiMlCount: number;
  sdeCount: number;
  eeCount: number;
  sources: SourceSyncHealth[];
}

export interface JobsStoreData {
  version: number;
  lastSyncedAt: string | null;
  nextSyncAt: string | null;
  refreshIntervalHours: number;
  jobs: JobPosting[];
  lastSyncSummary: SyncRunSummary | null;
  history: Array<{
    syncedAt: string;
    totalJobs: number;
    newJobsCount: number;
  }>;
}
