import type {
  CompanyBoardConfig,
  CompanyTier,
  CompStatus,
  DegreeFit,
  DomainTag,
  ExperienceLevel,
  JobPosting,
  RoleTrack,
  RoleType,
  SourceType,
} from "./types";
import { TIER1_INDIA_COMPANY_PATTERNS } from "./companies";

export interface RawJobInput {
  externalId: string;
  title: string;
  company: string;
  companySlug: string;
  companyConfig?: CompanyBoardConfig;
  location: string;
  allLocations?: string[];
  descriptionHtml?: string;
  descriptionPlain?: string;
  department?: string | null;
  url: string;
  source: SourceType;
  postedAt: string;
  salaryMinInr?: number | null;
  salaryMaxInr?: number | null;
  salaryRaw?: string | null;
}

const INDIAN_CITY_MAP: Array<{ pattern: RegExp; city: string }> = [
  { pattern: /\b(bengaluru|bangalore|blr)\b/i, city: "Bengaluru" },
  { pattern: /\b(hyderabad|hyd)\b/i, city: "Hyderabad" },
  { pattern: /\b(mumbai|navi mumbai|thane)\b/i, city: "Mumbai" },
  { pattern: /\b(pune)\b/i, city: "Pune" },
  { pattern: /\b(new delhi|delhi|ncr)\b/i, city: "Delhi NCR" },
  { pattern: /\b(gurgaon|gurugram)\b/i, city: "Gurugram" },
  { pattern: /\b(noida)\b/i, city: "Noida" },
  { pattern: /\b(chennai)\b/i, city: "Chennai" },
  { pattern: /\b(kolkata)\b/i, city: "Kolkata" },
  { pattern: /\b(ahmedabad)\b/i, city: "Ahmedabad" },
  { pattern: /\b(kochi|cochin)\b/i, city: "Kochi" },
  { pattern: /\b(trivandrum|thiruvananthapuram)\b/i, city: "Thiruvananthapuram" },
  { pattern: /\b(chandigarh)\b/i, city: "Chandigarh" },
  { pattern: /\b(jaipur)\b/i, city: "Jaipur" },
  { pattern: /\b(coimbatore)\b/i, city: "Coimbatore" },
];

const INDIA_COUNTRY_RE =
  /\b(india|karnataka|telangana|maharashtra|tamil nadu|haryana|uttar pradesh|west bengal|gujarat|kerala)\b/i;
const INDIA_CODE_CS_RE = /(?:,\s*|\()IND(?:\)|\b)|(?:,\s*|\()IN\)/;
const REMOTE_INDIA_RE =
  /remote[\s,/\-–—]*(?:\()?india\b|india[\s,/\-–—]*(?:\()?remote\b|work from home.*india/i;

export function detectIndiaLocation(
  location: string,
  allLocations?: string[]
): { isIndia: boolean; cities: string[]; isRemoteIndia: boolean; displayLocation: string } {
  const candidates = [location, ...(allLocations || [])].filter(Boolean);
  const matchedCities = new Set<string>();
  let isIndia = false;
  let isRemoteIndia = false;
  const indiaFragments: string[] = [];

  for (const loc of candidates) {
    let locIsIndia = false;
    if (INDIA_COUNTRY_RE.test(loc) || INDIA_CODE_CS_RE.test(loc)) {
      locIsIndia = true;
    }
    for (const { pattern, city } of INDIAN_CITY_MAP) {
      if (pattern.test(loc)) {
        matchedCities.add(city);
        locIsIndia = true;
      }
    }
    if (REMOTE_INDIA_RE.test(loc)) {
      isRemoteIndia = true;
      locIsIndia = true;
    }
    if (locIsIndia) {
      isIndia = true;
      indiaFragments.push(loc.trim());
    }
  }

  if (!isIndia) {
    return { isIndia: false, cities: [], isRemoteIndia: false, displayLocation: location };
  }

  const cities = Array.from(matchedCities);
  if (isRemoteIndia && cities.length === 0) {
    cities.push("Remote (India)");
  } else if (cities.length === 0) {
    cities.push("India");
  }

  let displayLocation: string;
  if (cities.length === 1 && (cities[0] === "India" || cities[0] === "Remote (India)")) {
    displayLocation = cities[0];
  } else if (cities.length > 0) {
    const cleanCities = cities.filter((c) => c !== "India" && c !== "Remote (India)");
    const base = cleanCities.slice(0, 2).join(" / ") || "India";
    const remoteTag = isRemoteIndia ? " · Remote" : "";
    displayLocation = base === "India" ? `India${remoteTag}` : `${base}${remoteTag}, India`;
  } else {
    displayLocation = indiaFragments[0] || "India";
  }

  return {
    isIndia: true,
    cities,
    isRemoteIndia,
    displayLocation,
  };
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// ── Non-engineering / non-technical exclusion rules ───────────────────────────
const NON_TECH_TITLE_RE =
  /\b(sales|account executive|account manager|business development|bdr|sdr|gtm|marketing|recruiter|recruiting|talent acquisition|hr\b|human resources|people partner|legal|counsel|attorney|finance|accounting|accountant|payroll|tax\b|workplace|facilities|executive assistant|customer success|success manager|partner manager|channel|events?\b|communications|public relations|\bpr\b|brand manager|copywriter|content writer|support specialist|customer support|technical support|helpdesk|tool admin|audit|operations manager|program manager|project manager|product manager|product marketing|solutions consultant|sales engineer|pre-?sales|deal desk|procurement|supply chain|compliance|policy|office manager|collection|lending|call center|bpo|it support|desktop support|salesforce admin|workday admin|business analyst|risk analyst|financial analyst|designer|ux\b|product design|visual design)\b/i;

// ── Leadership / overly senior exclusion rules ────────────────────────────────
const EXEC_OR_VERY_SENIOR_TITLE_RE =
  /\b(vp|vice president|director|head of|chief|distinguished|fellow|principal|staff|manager|tech lead|team lead|l5|l6|l7|ic5|ic6|iv|v|sde[\s-]*4)\b/i;

const SENIOR_TITLE_RE =
  /\b(senior|sr\.?|lead|iii|sde[\s-]*3|l4|ic4|mts\s*3|mts\s*4|architect)\b/i;

const INTERN_TITLE_RE =
  /\b(intern|internship|co-?op|student researcher|research trainee|summer analyst|graduate trainee|apprentice|campus intern)\b/i;

const NEW_GRAD_TITLE_RE =
  /\b(new grad|university grad|university graduate|campus|entry[\s-]*level|junior|jr\.?|associate|graduate engineer|graduate researcher|graduate ml|graduate ai|graduate software|graduate sde|early career|fresher|m\.?tech|masters grad|l3\b|ic1\b|ic2\b|sde[\s-]*1|sde[\s-]*i\b|swe[\s-]*1|engineer[\s-]*i\b|engineer[\s-]*1\b|scientist[\s-]*i\b|scientist[\s-]*1\b|mts[\s-]*1|research fellow|pre-?doctoral)\b/i;

// ── Track Matchers: AI/ML, EE/Silicon/Quant, and SDE/Systems ─────────────────
const AIML_TITLE_RE =
  /\b(ai\b|ml\b|machine learning|deep learning|artificial intelligence|llm|large language|genai|generative ai|nlp|natural language|computer vision|vision engineer|speech|audio|voice ai|multimodal|agentic|reinforcement learning|rlhf|post-?training|pre-?training|data scientist|applied scientist|research scientist|research engineer|mlops|ml platform|ai infrastructure|ai systems|ai compute|inference|foundation model|robotics|autonomous|perception|neural)\b/i;

const EE_HARDWARE_QUANT_TITLE_RE =
  /\b(silicon|asic|rtl|fpga|vlsi|hardware engineer|chip|verification engineer|physical design|soc\b|signal processing|dsp\b|embedded|firmware|gpu|cuda|triton|kernel|compiler|quant|quantitative|algorithmic trading|low[\s-]*latency)\b/i;

const SDE_TITLE_RE =
  /\b(software engineer|software development engineer|software developer|\bsde\b|\bswe\b|member of technical staff|\bmts\b|backend engineer|back[\s-]*end engineer|full[\s-]*stack|frontend engineer|front[\s-]*end engineer|systems engineer|distributed systems|infrastructure engineer|platform engineer|cloud engineer|data engineer|site reliability|\bsre\b|devops engineer|devsecops|security engineer|application engineer|android engineer|ios engineer|mobile engineer|database engineer|storage engineer|network engineer|performance engineer|production engineer|reliability engineer|developer productivity|build engineer)\b/i;

const EE_SIGNAL_RE =
  /\b(electrical engineering|\bee\b|\bece\b|electronics|vlsi|asic|rtl|fpga|verilog|systemverilog|silicon|hardware|embedded|firmware|gpu|cuda|triton|kernel|compiler|signal processing|dsp\b|audio|speech|robotics|autonomous|control systems|perception|lidar|sensor fusion|edge ai|quantization|hardware-?software|accelerator|soc\b|physical design|verification|hpc\b|infiniband|rdma|networking|low-?latency)\b/i;

const CSE_SIGNAL_RE =
  /\b(computer science|\bcse\b|\bcs\b|software engineering|backend|distributed systems|algorithms|data structures|llm|nlp|genai|mlops|data science|python|java|golang|typescript|kubernetes|spark|databricks|applied ai|databases|microservices)\b/i;

const MASTERS_SIGNAL_RE =
  /\b(master'?s|masters|\bm\.?s\.?\b|\bm\.?tech\b|\bm\.?e\.?\b|\bm\.?sc\b|\bphd\b|\bph\.?d\.?\b|graduate degree|post-?graduate|advanced degree|research publications|neurips|icml|iclr|cvpr|acl|emnlp|aaai|ieee|thesis)\b/i;

const SKILLS_DICTIONARY: Array<{ label: string; pattern: RegExp }> = [
  { label: "PyTorch", pattern: /\bpytorch\b/i },
  { label: "TensorFlow", pattern: /\btensorflow\b/i },
  { label: "JAX", pattern: /\bjax\b/i },
  { label: "LLMs / GenAI", pattern: /\b(llm|llms|large language model|genai|generative ai|transformer|rag\b)\b/i },
  { label: "RL / Post-Training", pattern: /\b(reinforcement learning|rlhf|dpo|grpo|post-?training)\b/i },
  { label: "CUDA / GPU", pattern: /\b(cuda|triton|nccl|gpu|tensorrt|vllm|rocm)\b/i },
  { label: "Python", pattern: /\bpython\b/i },
  { label: "C++", pattern: /\bc\+\+\b/i },
  { label: "Go", pattern: /\b(golang|\bgo\b(?=\s*[,/)&]|\s+programming|\s+engineer|\s+backend))\b/i },
  { label: "Java", pattern: /\bjava\b/i },
  { label: "Rust", pattern: /\brust\b/i },
  { label: "TypeScript / React", pattern: /\b(typescript|react|next\.?js|node\.?js)\b/i },
  { label: "Distributed Systems", pattern: /\b(distributed systems|microservices|grpc|kafka|consensus|raft|high[\s-]*scale)\b/i },
  { label: "Databases / SQL", pattern: /\b(postgres|postgresql|mysql|mongodb|clickhouse|redis|dynamodb|cassandra|sql\b)\b/i },
  { label: "K8s / Cloud", pattern: /\b(kubernetes|k8s|docker|aws\b|gcp\b|azure\b|terraform|mlops|spark|ray\b)\b/i },
  { label: "AI Silicon / RTL", pattern: /\b(verilog|systemverilog|rtl|asic|fpga|vlsi|soc\b|compiler|llvm|mlir)\b/i },
  { label: "Computer Vision", pattern: /\b(computer vision|opencv|yolo|diffusion|multimodal|3d vision)\b/i },
  { label: "NLP / Speech", pattern: /\b(nlp|natural language|asr\b|tts\b|speech|audio)\b/i },
  { label: "Robotics / Control", pattern: /\b(robotics|ros\b|slam\b|control|sensor fusion|autonomous)\b/i },
  { label: "Quant / Stats", pattern: /\b(stochastic|time series|bayesian|optimization|statistics|quantitative)\b/i },
];

export function extractYearsOfExperience(text: string): {
  minYears: number | null;
  maxYears: number | null;
} {
  const rangeRe = /\b(\d{1,2})\s*(?:to|[-–—])\s*(\d{1,2})\+?\s*(?:years?|yrs?)\b/gi;
  let minFound: number | null = null;
  let maxFound: number | null = null;

  for (const m of text.matchAll(rangeRe)) {
    const lo = Number(m[1]);
    const hi = Number(m[2]);
    if (lo <= 15 && hi <= 20 && lo <= hi) {
      if (minFound === null || lo < minFound) {
        minFound = lo;
        maxFound = hi;
      }
    }
  }
  if (minFound !== null) {
    return { minYears: minFound, maxYears: maxFound };
  }

  const plusRe =
    /(?:\b(\d{1,2})\s*\+\s*(?:years?|yrs?)\b|\b(?:minimum|at least|min\.?)\s*(?:of\s*)?(\d{1,2})\s*(?:years?|yrs?)\b)/gi;
  for (const m of text.matchAll(plusRe)) {
    const val = Number(m[1] || m[2]);
    if (!Number.isNaN(val) && val <= 20) {
      if (minFound === null || val < minFound) {
        minFound = val;
      }
    }
  }

  return { minYears: minFound, maxYears: null };
}

export function extractSalaryLpa(
  text: string,
  apiMinInr?: number | null,
  apiMaxInr?: number | null,
  apiRaw?: string | null
): { minLpa: number | null; maxLpa: number | null; raw: string | null } {
  if (apiMinInr || apiMaxInr) {
    const minLpa = apiMinInr ? Math.round((apiMinInr / 100000) * 10) / 10 : null;
    const maxLpa = apiMaxInr ? Math.round((apiMaxInr / 100000) * 10) / 10 : null;
    if ((minLpa && minLpa >= 2 && minLpa <= 300) || (maxLpa && maxLpa >= 2 && maxLpa <= 300)) {
      const raw =
        apiRaw ||
        (minLpa && maxLpa && minLpa !== maxLpa
          ? `₹${minLpa}–${maxLpa} LPA`
          : `₹${minLpa || maxLpa} LPA`);
      return { minLpa, maxLpa: maxLpa || minLpa, raw };
    }
  }

  const lpaRangeRe =
    /(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:L|Lakhs?|Lacs?)?\s*(?:to|[-–—])\s*(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:LPA|L\.P\.A\.|Lakhs?\s*(?:per\s*annum|p\.?a\.?)|Lacs?\s*(?:per\s*annum|p\.?a\.?)|L\s*(?:base|CTC|fixed))/i;
  const rMatch = text.match(lpaRangeRe);
  if (rMatch) {
    const minLpa = parseFloat(rMatch[1]);
    const maxLpa = parseFloat(rMatch[2]);
    if (minLpa >= 3 && maxLpa <= 250 && minLpa <= maxLpa) {
      return { minLpa, maxLpa, raw: rMatch[0].trim() };
    }
  }

  const lpaSingleRe =
    /(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d+)?)\+?\s*(?:LPA|L\.P\.A\.|Lakhs?\s*(?:per\s*annum|p\.?a\.?))/i;
  const sMatch = text.match(lpaSingleRe);
  if (sMatch) {
    const val = parseFloat(sMatch[1]);
    if (val >= 3 && val <= 250) {
      return { minLpa: val, maxLpa: val, raw: sMatch[0].trim() };
    }
  }

  const inrRangeRe =
    /(?:₹|INR|Rs\.?)\s*([\d,]{7,10})\s*(?:to|[-–—])\s*(?:₹|INR|Rs\.?)?\s*([\d,]{7,10})/i;
  const inrRMatch = text.match(inrRangeRe);
  if (inrRMatch) {
    const lo = parseInt(inrRMatch[1].replace(/,/g, ""), 10);
    const hi = parseInt(inrRMatch[2].replace(/,/g, ""), 10);
    if (lo >= 300000 && hi <= 30000000 && lo <= hi) {
      const minLpa = Math.round((lo / 100000) * 10) / 10;
      const maxLpa = Math.round((hi / 100000) * 10) / 10;
      return { minLpa, maxLpa, raw: `₹${minLpa}–${maxLpa} LPA` };
    }
  }

  return { minLpa: null, maxLpa: null, raw: null };
}

function detectDomains(
  title: string,
  body: string,
  roleTrack: RoleTrack,
  companyTier?: CompanyTier
): DomainTag[] {
  const combined = `${title} ${body.slice(0, 1400)}`;
  const domains: DomainTag[] = [];

  if (/\b(llm|genai|generative ai|agentic|rag\b|foundation model|post-?training|nlp|natural language|multimodal|speech|voice|audio)\b/i.test(combined)) {
    domains.push("LLM & GenAI");
  }
  if (/\b(machine learning|deep learning|applied ai|applied scientist|ml engineer|ai engineer|ai specialist|recommendation|ranking)\b/i.test(combined)) {
    domains.push("Applied AI / ML");
  }
  if (/\b(ai infrastructure|ai systems|ai compute|gpu|cuda|triton|kernel|inference|distributed training|hpc|cluster)\b/i.test(combined)) {
    domains.push("AI Infrastructure & Systems");
  }
  if (/\b(computer vision|robotics|autonomous|perception|lidar|slam|control systems|sensor fusion|3d vision)\b/i.test(combined)) {
    domains.push("Computer Vision & Robotics");
  }
  if (
    companyTier === "AI Silicon & EE" ||
    /\b(silicon|asic|rtl|fpga|vlsi|verilog|systemverilog|hardware|embedded|firmware|dsp|signal processing|accelerator|soc\b|compiler)\b/i.test(
      title
    )
  ) {
    domains.push("AI Silicon & Hardware (EE)");
  }
  if (/\b(data scientist|research scientist|research engineer|evaluations|applied research)\b/i.test(combined)) {
    domains.push("Data Science & Research");
  }
  if (
    companyTier === "Quant / HFT" ||
    /\b(quant|quantitative|algorithmic trading|alpha research|market making)\b/i.test(combined)
  ) {
    domains.push("Quant & Algorithmic ML");
  }
  if (/\b(mlops|ml platform|ai platform|model serving|feature store|kubeflow)\b/i.test(combined)) {
    domains.push("MLOps & Platform");
  }

  // SDE / Systems Domains
  if (/\b(backend|back-?end|distributed|api\b|microservices|storage|database|data engineer|core eng|systems engineer)\b/i.test(title) || (roleTrack === "sde" && /\b(distributed systems|backend|microservices|database)\b/i.test(combined))) {
    domains.push("Backend & Distributed Systems");
  }
  if (/\b(full[\s-]*stack|frontend|front-?end|\bui\b|web|mobile|ios\b|android|product engineer)\b/i.test(title)) {
    domains.push("Full-Stack & Product Eng");
  }
  if (/\b(cloud|infra|infrastructure|platform|sre\b|site reliability|devops|kubernetes|reliability|production engineer)\b/i.test(title)) {
    domains.push("Cloud, Infra & Platform");
  }
  if (/\b(security|devsecops|cryptography|appsec|threat|kernel|network|networking)\b/i.test(title)) {
    domains.push("Security & Systems Eng");
  }

  if (domains.length === 0) {
    if (roleTrack === "sde") domains.push("Backend & Distributed Systems");
    else if (roleTrack === "ee-hardware") domains.push("AI Silicon & Hardware (EE)");
    else domains.push("Applied AI / ML");
  }

  return Array.from(new Set(domains)).slice(0, 3);
}

function buildSnippet(plain: string, title: string, company: string): string {
  if (!plain || plain.length < 40) {
    return `${title} at ${company} in India — click Apply Direct to review full job details on the official career portal.`;
  }
  const cleaned = plain
    .replace(/^(about\s+the\s+role|about\s+us|job\s+description|overview|position\s+summary)[:\s-]*/i, "")
    .trim();
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter((s) => s.length > 25);
  const picked = sentences.slice(0, 2).join(" ");
  const out = picked || cleaned.slice(0, 220);
  return out.length > 240 ? `${out.slice(0, 237).trim()}...` : out;
}

/**
 * Classifies and filters a raw ATS/aggregator posting for:
 * - India location
 * - Technical AI/ML, EE/Silicon/Quant, OR SDE/Systems roles
 * - Full-Time New Grad / Early-Career / Mid (<=5y) OR Internships
 * - Base fixed salary > 20 LPA (explicit >= 20 LPA OR curated Tier-1 >20 LPA employer)
 */
export function classifyAndFilterJob(
  raw: RawJobInput,
  existingFirstSeen?: string
): JobPosting | null {
  const title = (raw.title || "").trim();
  if (!title) return null;

  // 1. Strict India location check
  const loc = detectIndiaLocation(raw.location || "", raw.allLocations);
  if (!loc.isIndia) return null;

  // 2. Reject non-engineering roles
  if (NON_TECH_TITLE_RE.test(title)) return null;

  // 3. Reject executive / principal / staff / manager roles
  if (EXEC_OR_VERY_SENIOR_TITLE_RE.test(title)) return null;

  const plainBody = raw.descriptionPlain
    ? raw.descriptionPlain.replace(/\s+/g, " ").trim()
    : raw.descriptionHtml
      ? stripHtml(raw.descriptionHtml)
      : "";

  const companyConfig = raw.companyConfig;
  const titleMatchesAiMl = AIML_TITLE_RE.test(title);
  const titleMatchesEeQuant = EE_HARDWARE_QUANT_TITLE_RE.test(title);
  const titleMatchesSde = SDE_TITLE_RE.test(title);

  // Must be a genuine technical engineering / research / science / hardware / quant role
  if (!titleMatchesAiMl && !titleMatchesEeQuant && !titleMatchesSde) {
    return null;
  }

  // Determine Primary Role Track
  let roleTrack: RoleTrack;
  if (titleMatchesAiMl) {
    roleTrack = "ai-ml";
  } else if (
    titleMatchesEeQuant ||
    companyConfig?.tier === "AI Silicon & EE" ||
    companyConfig?.tier === "Quant / HFT"
  ) {
    roleTrack = "ee-hardware";
  } else if (
    companyConfig?.tier === "Frontier AI" &&
    /\b(research|model|training|inference|agent)\b/i.test(title)
  ) {
    roleTrack = "ai-ml";
  } else {
    roleTrack = "sde";
  }

  // 4. Role type & experience level
  const isIntern = INTERN_TITLE_RE.test(title);
  const roleType: RoleType = isIntern ? "internship" : "full-time";
  const { minYears, maxYears } = extractYearsOfExperience(`${title} ${plainBody.slice(0, 4000)}`);

  // Hard reject full-time jobs explicitly requiring 6+ years of experience
  if (!isIntern && minYears !== null && minYears >= 6) {
    return null;
  }

  let experienceLevel: ExperienceLevel;
  const hasMidOrSeniorTitle =
    SENIOR_TITLE_RE.test(title) || /\b(ii|sde[\s-]*2|swe[\s-]*2|mts\s*2)\b/i.test(title);
  if (isIntern) {
    experienceLevel = "intern";
  } else if (minYears !== null && minYears >= 4) {
    experienceLevel = "mid-level";
  } else if (minYears !== null && minYears >= 2) {
    experienceLevel = SENIOR_TITLE_RE.test(title) ? "mid-level" : "early-career";
  } else if (
    (NEW_GRAD_TITLE_RE.test(title) && !hasMidOrSeniorTitle) ||
    (!hasMidOrSeniorTitle && minYears !== null && minYears <= 1) ||
    (!hasMidOrSeniorTitle &&
      minYears === null &&
      /\b(0[\s-]*1|0[\s-]*2|no prior experience|recent graduate|new graduate|university graduate|m\.?tech|master'?s degree)\b/i.test(
        plainBody.slice(0, 3500)
      ))
  ) {
    experienceLevel = "new-grad";
  } else if (SENIOR_TITLE_RE.test(title)) {
    experienceLevel = "mid-level";
  } else {
    experienceLevel = "early-career";
  }

  // 5. Compensation > 20 LPA Gate
  const salary = extractSalaryLpa(
    `${title} ${plainBody}`,
    raw.salaryMinInr,
    raw.salaryMaxInr,
    raw.salaryRaw
  );

  // Hard reject any full-time job that explicitly lists a salary strictly below 20 LPA
  if (!isIntern && salary.maxLpa !== null && salary.maxLpa < 20) {
    return null;
  }

  const isTier1Company =
    Boolean(companyConfig && companyConfig.minEstimatedBaseLpa >= 20) ||
    TIER1_INDIA_COMPANY_PATTERNS.some((re) => re.test(raw.company));

  let compStatus: CompStatus;
  if (
    !isIntern &&
    salary.minLpa !== null &&
    (salary.minLpa >= 20 || (salary.maxLpa !== null && salary.maxLpa >= 20))
  ) {
    compStatus = "verified_20plus";
  } else if (isIntern && isTier1Company) {
    compStatus = "intern_tier1";
  } else if (!isIntern && isTier1Company) {
    compStatus = "tier1_est_20plus";
  } else {
    return null;
  }

  const estimatedBandLpa = isIntern
    ? companyConfig?.estimatedStipend || "₹1.0–1.8L/mo stipend (est.)"
    : salary.raw
      ? salary.raw
      : companyConfig?.estimatedBaseLpa || "₹22–40 LPA base (est.)";

  // 6. CSE / EE Degree Fit & Masters Signal
  const fullText = `${title} ${raw.department || ""} ${plainBody.slice(0, 3000)}`;
  const hasEe =
    roleTrack === "ee-hardware" ||
    EE_SIGNAL_RE.test(fullText) ||
    Boolean(companyConfig?.eeStrong);
  const hasCse =
    roleTrack === "sde" ||
    roleTrack === "ai-ml" ||
    CSE_SIGNAL_RE.test(fullText);

  let degreeFit: DegreeFit = "CSE";
  if (hasEe && hasCse) {
    degreeFit = "CSE/EE";
  } else if (hasEe && !hasCse) {
    degreeFit = "EE";
  } else {
    degreeFit = "CSE";
  }

  const mastersFriendly =
    MASTERS_SIGNAL_RE.test(fullText) ||
    isIntern ||
    experienceLevel === "new-grad" ||
    roleTrack === "ai-ml" ||
    roleTrack === "ee-hardware";

  // 7. Domains & Skills
  const domains = detectDomains(title, plainBody, roleTrack, companyConfig?.tier);
  const skills = SKILLS_DICTIONARY.filter((s) => s.pattern.test(fullText))
    .map((s) => s.label)
    .slice(0, 6);

  // 8. Relevance Score (0–99)
  let score = 55;
  if (roleTrack === "ai-ml" || roleTrack === "ee-hardware") score += 10;
  else score += 6;
  if (experienceLevel === "new-grad" || experienceLevel === "intern") score += 14;
  else if (experienceLevel === "early-career") score += 8;
  if (mastersFriendly) score += 6;
  if (compStatus === "verified_20plus") score += 8;
  if (companyConfig?.tier === "Frontier AI" || companyConfig?.tier === "Quant / HFT") score += 6;
  if (minYears !== null && minYears <= 2) score += 5;
  score = Math.min(99, Math.max(40, score));

  const nowIso = new Date().toISOString();
  const postedAtIso = (() => {
    const parsed = Date.parse(raw.postedAt);
    return Number.isNaN(parsed) ? nowIso : new Date(parsed).toISOString();
  })();

  const id = `${raw.source}:${raw.companySlug}:${raw.externalId}`;
  const firstSeenAt = existingFirstSeen || nowIso;

  return {
    id,
    title,
    company: raw.company,
    companySlug: raw.companySlug,
    companyTier: companyConfig?.tier || "Big Tech & Cloud",
    location: loc.displayLocation,
    cities: loc.cities,
    isRemoteIndia: loc.isRemoteIndia,
    roleType,
    roleTrack,
    experienceLevel,
    minYearsExp: minYears,
    maxYearsExp: maxYears,
    degreeFit,
    mastersFriendly,
    domains,
    compStatus,
    salaryMinLpa: salary.minLpa,
    salaryMaxLpa: salary.maxLpa,
    salaryRaw: salary.raw,
    estimatedBandLpa,
    url: raw.url,
    source: raw.source,
    department: raw.department || null,
    postedAt: postedAtIso,
    firstSeenAt,
    isNewSinceLastSync: !existingFirstSeen,
    snippet: buildSnippet(plainBody, title, raw.company),
    skills,
    matchScore: score,
  };
}
