import type { CompanyTier } from "./types";

export type TimelineStatus =
  | "open_live_ats"
  | "open_window"
  | "upcoming_soon"
  | "pending_later"
  | "likely_closed";

export type TimelineTrack = "AI/ML" | "SDE" | "EE/Silicon" | "Quant";

export interface HiringCycleEntry {
  id: string;
  company: string;
  /** Matches CURATED_COMPANIES slug when tracked directly on live ATS */
  companySlug?: string;
  tier: CompanyTier;
  roles: string;
  tracks: TimelineTrack[];
  estimatedBaseLpa: string;
  /** Calendar month 1..12 (0 = rolling / year-round) */
  openMonth: number;
  /** Calendar month 1..12 (0 = rolling / year-round) */
  closeMonth: number;
  cycleLabel: string;
  secondaryWindow?: string;
  applyUrl: string;
  mtechNotes: string;
}

export const RECRUITING_MONTHS: Array<{ monthNum: number; label: string }> = [
  { monthNum: 7, label: "Jul" },
  { monthNum: 8, label: "Aug" },
  { monthNum: 9, label: "Sep" },
  { monthNum: 10, label: "Oct" },
  { monthNum: 11, label: "Nov" },
  { monthNum: 12, label: "Dec" },
  { monthNum: 1, label: "Jan" },
  { monthNum: 2, label: "Feb" },
  { monthNum: 3, label: "Mar" },
  { monthNum: 4, label: "Apr" },
  { monthNum: 5, label: "May" },
  { monthNum: 6, label: "Jun" },
];

/**
 * Converts calendar month (1..12) to recruiting-year index (Jul = 0 ... Jun = 11).
 */
export function toRecruitingIndex(monthNum: number): number {
  return monthNum >= 7 ? monthNum - 7 : monthNum + 5;
}

export function isMonthInCycle(
  monthNum: number,
  openMonth: number,
  closeMonth: number
): boolean {
  if (openMonth === 0 || closeMonth === 0) return true;
  const idx = toRecruitingIndex(monthNum);
  const start = toRecruitingIndex(openMonth);
  const end = toRecruitingIndex(closeMonth);
  return idx >= start && idx <= end;
}

export function computeTimelineStatus(
  entry: HiringCycleEntry,
  currentMonth: number,
  liveEntryJobsCount: number
): TimelineStatus {
  if (liveEntryJobsCount > 0) {
    return "open_live_ats";
  }
  if (entry.openMonth === 0 || entry.closeMonth === 0) {
    return "open_window";
  }

  const cur = toRecruitingIndex(currentMonth);
  const start = toRecruitingIndex(entry.openMonth);
  const end = toRecruitingIndex(entry.closeMonth);

  if (cur >= start && cur <= end) {
    return "open_window";
  }
  if (cur < start && start - cur <= 2) {
    return "upcoming_soon";
  }
  if (cur < start) {
    return "pending_later";
  }
  return "likely_closed";
}

/**
 * 24 Major India New Grad & M.Tech (0–1y, >20 LPA) Annual Hiring Cycles.
 * Recruiting year follows India campus + off-campus cycle (Jul -> Jun).
 */
export const HIRING_TIMELINE_ENTRIES: HiringCycleEntry[] = [
  // ── Big Tech & Cloud ────────────────────────────────────────────────────────
  {
    id: "google-india",
    company: "Google / DeepMind India",
    tier: "Big Tech & Cloud",
    roles: "SWE (University Grad L3), AI/ML Research, Student Researcher",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹24–38 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "Off-campus / Spring wave: Jan – Feb",
    applyUrl: "https://www.google.com/about/careers/applications/students/",
    mtechNotes:
      "M.Tech CSE/EE eligible for University Grad SWE & Research roles; referral + fast OA.",
  },
  {
    id: "microsoft-india",
    company: "Microsoft & MSR India",
    tier: "Big Tech & Cloud",
    roles: "SWE (L59), Research Fellow (MSR), Applied Scientist",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹22–34 LPA base",
    openMonth: 8,
    closeMonth: 11,
    cycleLabel: "Aug – Nov",
    secondaryWindow: "MSR Research Fellow: Dec – Feb",
    applyUrl: "https://careers.microsoft.com/students/us/en/ind-university-roles",
    mtechNotes:
      "MSR India Research Fellow & Applied Scientist strongly favor M.Tech AI/ML thesis candidates.",
  },
  {
    id: "amazon-india",
    company: "Amazon / AWS India",
    tier: "Big Tech & Cloud",
    roles: "SDE-1, Applied Scientist I, ML Scientist",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹21–32 LPA base",
    openMonth: 9,
    closeMonth: 12,
    cycleLabel: "Sep – Dec",
    secondaryWindow: "Off-campus WOW / Spring: Feb – Apr",
    applyUrl: "https://www.amazon.jobs/en/teams/university-recruiting",
    mtechNotes:
      "Applied Scientist I & SDE-1 off-campus drives open in autumn and again in late winter.",
  },
  {
    id: "apple-india",
    company: "Apple India",
    tier: "Big Tech & Cloud",
    roles: "Silicon Design (EE), ML Engineer, Core SWE",
    tracks: ["AI/ML", "SDE", "EE/Silicon"],
    estimatedBaseLpa: "₹24–38 LPA base",
    openMonth: 9,
    closeMonth: 11,
    cycleLabel: "Sep – Nov",
    secondaryWindow: "Spring graduate hiring: Feb – Mar",
    applyUrl: "https://www.apple.com/careers/in/students.html",
    mtechNotes:
      "Strong M.Tech EE/VLSI & ML hiring in Bengaluru & Hyderabad for Silicon and Siri/AI teams.",
  },
  {
    id: "adobe-india",
    company: "Adobe & Adobe Research India",
    tier: "Big Tech & Cloud",
    roles: "MTS-1 (SWE), Research Associate (AI/GenAI)",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹22–32 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "Off-campus / SheCodes: Jan – Mar",
    applyUrl: "https://www.adobe.com/careers/university.html",
    mtechNotes:
      "Adobe Research (Bengaluru/Noida) hires M.Tech AI/ML grads with top-tier CV/NLP publications.",
  },
  {
    id: "uber-india",
    company: "Uber India",
    tier: "Big Tech & Cloud",
    roles: "Software Engineer I (L3), Applied ML Scientist",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹26–38 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "UberStar / Spring batch: Feb – Mar",
    applyUrl: "https://www.uber.com/us/en/careers/teams/university/",
    mtechNotes:
      "Hard DSA + systems rounds; M.Tech grads eligible for L3 SDE & Pricing/Maps ML teams.",
  },
  {
    id: "atlassian-india",
    company: "Atlassian India",
    tier: "Big Tech & Cloud",
    roles: "Software Engineer (P30 New Grad)",
    tracks: ["SDE"],
    estimatedBaseLpa: "₹24–34 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "Spring off-campus: Jan – Feb",
    applyUrl: "https://www.atlassian.com/company/careers/students",
    mtechNotes:
      "High base + remote-friendly India policy; targets clean DSA, LLD, and system fundamentals.",
  },
  {
    id: "linkedin-india",
    company: "LinkedIn India",
    tier: "Big Tech & Cloud",
    roles: "Software Engineer (Systems & AI/Relevance)",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹24–34 LPA base",
    openMonth: 9,
    closeMonth: 11,
    cycleLabel: "Sep – Nov",
    applyUrl: "https://careers.linkedin.com/Students",
    mtechNotes:
      "Hires M.Tech CSE grads in Bengaluru for feed ranking, search, and backend infrastructure.",
  },
  {
    id: "salesforce-servicenow",
    company: "Salesforce & ServiceNow India",
    tier: "Big Tech & Cloud",
    roles: "AMTS (New Grad SWE), AI/ML Associate Engineer",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹21–30 LPA base",
    openMonth: 8,
    closeMonth: 11,
    cycleLabel: "Aug – Nov",
    secondaryWindow: "Winter graduate batch: Jan – Mar",
    applyUrl: "https://careers.salesforce.com/en/university/",
    mtechNotes:
      "Both Hyderabad & Bengaluru R&D centers run large M.Tech/B.Tech campus + Futureforce intakes.",
  },

  // ── Frontier AI & Cloud Infra (Cross-linked with Live ATS!) ─────────────────
  {
    id: "openai-india",
    company: "OpenAI",
    companySlug: "openai",
    tier: "Frontier AI",
    roles: "Applied AI Engineer, Member of Technical Staff",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹45–85+ LPA base",
    openMonth: 0,
    closeMonth: 0,
    cycleLabel: "Rolling (Year-round)",
    applyUrl: "https://openai.com/careers/",
    mtechNotes:
      "Growing India engineering & applied AI presence; selective hiring based on strong AI/systems portfolio.",
  },
  {
    id: "anthropic-india",
    company: "Anthropic",
    companySlug: "anthropic",
    tier: "Frontier AI",
    roles: "Applied AI Engineer / Architect",
    tracks: ["AI/ML"],
    estimatedBaseLpa: "₹45–85+ LPA base",
    openMonth: 0,
    closeMonth: 0,
    cycleLabel: "Rolling (Year-round)",
    applyUrl: "https://www.anthropic.com/careers",
    mtechNotes:
      "Selective India openings in Bengaluru/Mumbai; strong LLM, evals, and systems engineering background.",
  },
  {
    id: "sarvam-india",
    company: "Sarvam AI",
    companySlug: "sarvam",
    tier: "Frontier AI",
    roles: "AI/ML Engineer, Data Scientist, Backend API Engineer",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹24–45 LPA base",
    openMonth: 0,
    closeMonth: 0,
    cycleLabel: "Rolling (Year-round)",
    applyUrl: "https://jobs.ashbyhq.com/sarvam",
    mtechNotes:
      "Top sovereign AI lab in India (Bengaluru/Delhi); actively hires M.Tech/MS graduates in speech, LLMs & infra.",
  },
  {
    id: "databricks-india",
    company: "Databricks India",
    companySlug: "databricks",
    tier: "Big Tech & Cloud",
    roles: "Software Engineer (University Grad), ML Systems",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹28–45 LPA base",
    openMonth: 8,
    closeMonth: 11,
    cycleLabel: "Aug – Nov",
    secondaryWindow: "Spring graduate window: Jan – Mar",
    applyUrl: "https://www.databricks.com/company/careers/university-recruiting",
    mtechNotes:
      "Bengaluru R&D hub focuses heavily on Spark, distributed systems, and Mosaic AI infrastructure.",
  },
  {
    id: "rubrik-india",
    company: "Rubrik India",
    companySlug: "rubrik",
    tier: "Big Tech & Cloud",
    roles: "Software Engineer (New Grad), AI Agentic Systems",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹28–44 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "Winter Intern/Grad: Dec – Feb",
    applyUrl: "https://www.rubrik.com/company/careers/university",
    mtechNotes:
      "Known for top-of-market India new-grad base; strong focus on concurrency, storage, and systems.",
  },
  {
    id: "stripe-india",
    company: "Stripe India",
    companySlug: "stripe",
    tier: "Big Tech & Cloud",
    roles: "Software Engineer (New Grad), ML Infrastructure",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹30–48 LPA base",
    openMonth: 9,
    closeMonth: 11,
    cycleLabel: "Sep – Nov",
    applyUrl: "https://stripe.com/jobs/university",
    mtechNotes:
      "Practical coding, debugging, and API design interviews in Bengaluru.",
  },

  // ── AI Silicon & EE Hardware ────────────────────────────────────────────────
  {
    id: "nvidia-india",
    company: "NVIDIA India",
    tier: "AI Silicon & EE",
    roles: "Deep Learning / CUDA SW, ASIC / VLSI / Architecture (EE)",
    tracks: ["AI/ML", "EE/Silicon", "SDE"],
    estimatedBaseLpa: "₹24–40 LPA base",
    openMonth: 8,
    closeMonth: 11,
    cycleLabel: "Aug – Nov",
    secondaryWindow: "Off-campus & Internships: Jan – Mar",
    applyUrl: "https://www.nvidia.com/en-in/about-nvidia/careers/university-recruiting/",
    mtechNotes:
      "#1 target for M.Tech EE & CSE: massive intake in Bengaluru, Pune & Hyderabad across CUDA, TensorRT & RTL.",
  },
  {
    id: "qualcomm-india",
    company: "Qualcomm India",
    tier: "AI Silicon & EE",
    roles: "ML/Edge AI Engineer, DSP/Modem, VLSI/SoC Engineer",
    tracks: ["AI/ML", "EE/Silicon"],
    estimatedBaseLpa: "₹21–32 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "Spring M.Tech hiring: Jan – Mar",
    applyUrl: "https://www.qualcomm.com/company/careers/students",
    mtechNotes:
      "Heavy M.Tech EE/ECE hiring in Hyderabad, Bengaluru & Chennai for Edge AI, NPU, and 5G/DSP.",
  },
  {
    id: "amd-broadcom-india",
    company: "AMD & Broadcom India",
    tier: "AI Silicon & EE",
    roles: "Silicon Design, ROCm/AI Compiler, Firmware & Verification",
    tracks: ["EE/Silicon", "SDE"],
    estimatedBaseLpa: "₹21–33 LPA base",
    openMonth: 9,
    closeMonth: 11,
    cycleLabel: "Sep – Nov",
    secondaryWindow: "Winter intake: Jan – Mar",
    applyUrl: "https://careers.amd.com/students",
    mtechNotes:
      "Strong M.Tech EE & CSE demand for GPU architecture, ROCm compilers, and high-speed networking ASICs.",
  },
  {
    id: "texas-instruments-india",
    company: "Texas Instruments India",
    tier: "AI Silicon & EE",
    roles: "Analog/Digital Design, Embedded Systems, Edge AI DSP",
    tracks: ["EE/Silicon"],
    estimatedBaseLpa: "₹21–30 LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    applyUrl: "https://careers.ti.com/students-and-graduates/",
    mtechNotes:
      "Premier M.Tech EE/ECE recruiter in Bengaluru; interviews test analog, digital, and signal processing depth.",
  },
  {
    id: "ai-silicon-startups",
    company: "Cerebras / Tenstorrent / SambaNova",
    companySlug: "tenstorrent",
    tier: "AI Silicon & EE",
    roles: "AI Compiler Intern/New Grad, ML Systems, Silicon Engineer",
    tracks: ["AI/ML", "EE/Silicon", "SDE"],
    estimatedBaseLpa: "₹25–48 LPA base",
    openMonth: 0,
    closeMonth: 0,
    cycleLabel: "Rolling (Year-round)",
    applyUrl: "https://boards.greenhouse.io/tenstorrent",
    mtechNotes:
      "Bengaluru AI accelerator hubs actively hiring M.Tech CSE/EE grads for MLIR/LLVM compilers & kernels.",
  },

  // ── Quant / HFT ─────────────────────────────────────────────────────────────
  {
    id: "tower-research-india",
    company: "Tower Research Capital",
    companySlug: "towerresearchcapital",
    tier: "Quant / HFT",
    roles: "Quantitative Analyst, Core C++ / Low-Latency Systems",
    tracks: ["Quant", "SDE", "EE/Silicon"],
    estimatedBaseLpa: "₹35–65+ LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    applyUrl: "https://www.tower-research.com/open-positions",
    mtechNotes:
      "Gurugram & Mumbai desks hire top IIT/IISc CSE/EE grads for ultra-low-latency C++, FPGA & Quant ML.",
  },
  {
    id: "imc-deshaw-india",
    company: "IMC Trading & D. E. Shaw India",
    companySlug: "imc",
    tier: "Quant / HFT",
    roles: "Quant Trader/Researcher, Software Engineer (Data/C++)",
    tracks: ["Quant", "SDE", "AI/ML"],
    estimatedBaseLpa: "₹32–60+ LPA base",
    openMonth: 8,
    closeMonth: 10,
    cycleLabel: "Aug – Oct",
    secondaryWindow: "Off-campus Data/SWE: Jan – Feb",
    applyUrl: "https://www.imc.com/ap/careers/students",
    mtechNotes:
      "Mumbai & Hyderabad offices; deep probability, systems C++, and Python/ML data engineering.",
  },
  {
    id: "india-hft-quant",
    company: "Quadeye / Graviton / AlphaGrep",
    tier: "Quant / HFT",
    roles: "Quant Researcher, Low-Latency C++ / FPGA Engineer",
    tracks: ["Quant", "SDE", "EE/Silicon"],
    estimatedBaseLpa: "₹35–65+ LPA base",
    openMonth: 9,
    closeMonth: 11,
    cycleLabel: "Sep – Nov",
    applyUrl: "https://www.quadeye.com/careers/",
    mtechNotes:
      "Gurugram/Bengaluru HFT firms hiring CSE/EE grads for kernel-bypass networking, FPGA & ML alpha.",
  },

  // ── India High-Comp Tech Unicorns ───────────────────────────────────────────
  {
    id: "india-unicorns-grad",
    company: "Flipkart / PhonePe / Razorpay / Meesho / CRED",
    companySlug: "meesho",
    tier: "India Unicorn",
    roles: "SDE-1, Data Scientist I, ML Engineer I",
    tracks: ["AI/ML", "SDE"],
    estimatedBaseLpa: "₹22–36 LPA base",
    openMonth: 9,
    closeMonth: 12,
    cycleLabel: "Sep – Dec",
    secondaryWindow: "Spring off-campus / hackathons (GRiD, Techathon): Feb – Apr",
    applyUrl: "https://www.flipkartcareers.com/#!/joblist",
    mtechNotes:
      "Watch Flipkart GRiD, Meesho Dice, and Razorpay off-campus drives — top M.Tech/B.Tech entry >22 LPA.",
  },
];
