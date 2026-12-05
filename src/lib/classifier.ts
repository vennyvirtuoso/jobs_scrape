import type {
  CompanyBoardConfig,
  CompanyTier,
  CompStatus,
  DegreeFit,
  DomainTag,
  ExperienceLevel,
  JobPosting,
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

// ── Non-technical exclusion rules ─────────────────────────────────────────────
const NON_TECH_TITLE_RE =
  /\b(sales|account executive|account manager|business development|bdr|sdr|gtm|marketing|recruiter|recruiting|talent acquisition|hr\b|human resources|people partner|legal|counsel|attorney|finance|accounting|accountant|payroll|tax\b|workplace|facilities|executive assistant|customer success|success manager|partner manager|channel|events?\b|communications|public relations|\bpr\b|brand manager|copywriter|content writer|support specialist|customer support|technical support|helpdesk|tool admin|audit|operations manager|program manager|project manager|product marketing|solutions consultant|sales engineer|pre-?sales|deal desk|procurement|supply chain|compliance|policy|office manager)\b/i;

// ── Non-AI-domain software titles to skip unless title itself has AI/ML ───────
const NON_AIML_SWE_TITLE_RE =
  /\b(\(ui\)|ui engineer|frontend|front-?end|ios\b|android\b|mobile engineer|qa\b|quality assurance|sdet|test engineer|enterprise applications|application security|workday|salesforce admin|it engineer)\b/i;

// ── Leadership / overly senior exclusion rules ────────────────────────────────
const EXEC_OR_VERY_SENIOR_TITLE_RE =
  /\b(vp|vice president|director|head of|chief|distinguished|fellow|principal|staff|manager|tech lead|team lead|l5|l6|l7|ic5|ic6|iv|v)\b/i;

const SENIOR_TITLE_RE =
  /\b(senior|sr\.?|lead|iii|sde[\s-]*3|l4|ic4|mts\s*3|mts\s*4|architect)\b/i;

const INTERN_TITLE_RE =
  /\b(intern|internship|co-?op|student researcher|research trainee|summer analyst|graduate trainee|apprentice|campus intern)\b/i;

const NEW_GRAD_TITLE_RE =
  /\b(new grad|university grad|university graduate|campus|entry[\s-]*level|junior|jr\.?|associate|graduate engineer|graduate researcher|graduate ml|graduate ai|early career|fresher|l3\b|ic1\b|ic2\b|sde[\s-]*1|sde[\s-]*i\b|engineer[\s-]*i\b|engineer[\s-]*1\b|scientist[\s-]*i\b|scientist[\s-]*1\b|mts[\s-]*1|research fellow|pre-?doctoral)\b/i;

// ── AI / ML / EE Technical Domain Matchers ────────────────────────────────────
const STRONG_AIML_TITLE_RE =
  /\b(ai\b|ml\b|machine learning|deep learning|artificial intelligence|llm|large language|genai|generative ai|nlp|natural language|computer vision|vision engineer|speech|audio|voice ai|multimodal|agentic|reinforcement learning|rlhf|post-?training|pre-?training|data scientist|applied scientist|research scientist|research engineer|mlops|ml platform|ai infrastructure|ai systems|ai compute|gpu|cuda|triton|kernel|inference|foundation model|robotics|autonomous|perception|quant|quantitative|algorithmic trading|signal processing|dsp|embedded ai|edge ai|neural|silicon|asic|rtl|fpga|vlsi|hardware engineer|chip|compiler|verification engineer|physical design|soc\b)\b/i;

const LAB_GENERAL_TECH_TITLE_RE =
  /\b(member of technical staff|mts\b|software engineer|systems engineer|researcher|distributed systems|backend engineer|infrastructure engineer|compiler engineer|performance engineer|data engineer)\b/i;

const STRONG_AIML_BODY_RE =
  /\b(pytorch|tensorflow|jax|machine learning|deep learning|large language model|llm|transformer|diffusion|computer vision|nlp|reinforcement learning|cuda|triton|gpu cluster|neural network|fine-?tuning|rag\b|vllm|tensorrt|onnx|mlops|scikit-?learn|verilog|systemverilog|rtl|fpga|asic|signal processing|kalman|slam\b|quantitative research|stochastic)\b/i;

const EE_SIGNAL_RE =
  /\b(electrical engineering|\bee\b|\bece\b|electronics|vlsi|asic|rtl|fpga|verilog|systemverilog|silicon|hardware|embedded|firmware|gpu|cuda|triton|kernel|compiler|signal processing|dsp\b|audio|speech|robotics|autonomous|control systems|perception|lidar|sensor fusion|edge ai|quantization|hardware-?software|accelerator|soc\b|physical design|verification|hpc\b|infiniband|rdma|networking|low-?latency|fpga)\b/i;

const CSE_SIGNAL_RE =
  /\b(computer science|\bcse\b|\bcs\b|llm|nlp|natural language|genai|generative ai|agentic|rag\b|distributed systems|mlops|data science|data scientist|python|pytorch|tensorflow|kubernetes|spark|databricks|software engineer|applied ai|search|retrieval|recommendation|ranking)\b/i;

const MASTERS_SIGNAL_RE =
  /\b(master'?s|masters|\bm\.?s\.?\b|\bm\.?tech\b|\bm\.?e\.?\b|\bm\.?sc\b|\bphd\b|\bph\.?d\.?\b|graduate degree|post-?graduate|advanced degree|research publications|neurips|icml|iclr|cvpr|acl|emnlp|aaai|ieee|thesis)\b/i;

const SKILLS_DICTIONARY: Array<{ label: string; pattern: RegExp }> = [
  { label: "PyTorch", pattern: /\bpytorch\b/i },
  { label: "TensorFlow", pattern: /\btensorflow\b/i },
  { label: "JAX", pattern: /\bjax\b/i },
  { label: "LLMs / GenAI", pattern: /\b(llm|llms|large language model|genai|generative ai|transformer|rag\b)\b/i },
  { label: "RL / Post-Training", pattern: /\b(reinforcement learning|rlhf|dpo|grpo|post-?training)\b/i },
  { label: "CUDA / GPU", pattern: /\b(cuda|triton|nccl|gpu|tensorrt|vllm|rocm)\b/i },
  { label: "C++", pattern: /\bc\+\+\b/i },
  { label: "Python", pattern: /\bpython\b/i },
  { label: "Rust", pattern: /\brust\b/i },
  { label: "Computer Vision", pattern: /\b(computer vision|opencv|yolo|diffusion|multimodal|3d vision)\b/i },
  { label: "NLP / Speech", pattern: /\b(nlp|natural language|asr\b|tts\b|speech|audio)\b/i },
  { label: "MLOps / K8s", pattern: /\b(mlops|kubernetes|k8s|docker|ray\b|airflow|mlflow|spark)\b/i },
  { label: "AI Silicon / RTL", pattern: /\b(verilog|systemverilog|rtl|asic|fpga|vlsi|soc\b|compiler|llvm|mlir)\b/i },
  { label: "Robotics / Control", pattern: /\b(robotics|ros\b|slam\b|control|sensor fusion|autonomous)\b/i },
  { label: "Quant / Stats", pattern: /\b(stochastic|time series|bayesian|optimization|statistics|quantitative)\b/i },
];

export function extractYearsOfExperience(text: string): {
  minYears: number | null;
  maxYears: number | null;
} {
  // Range patterns: "0-2 years", "1 - 3+ years", "2 to 4 years"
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

  // Plus patterns: "2+ years", "at least 3 years", "minimum 5 years"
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

/**
 * Extracts explicit INR annual salary in LPA (Lakhs Per Annum) from JD text or API numbers.
 */
export function extractSalaryLpa(
  text: string,
  apiMinInr?: number | null,
  apiMaxInr?: number | null,
  apiRaw?: string | null
): { minLpa: number | null; maxLpa: number | null; raw: string | null } {
  // 1. Check API-provided INR fields first (e.g. Adzuna India / JSearch)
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

  // 2. Match explicit LPA / Lakhs patterns in text: "20-35 LPA", "₹25 LPA", "24L - 36L", "25 Lakhs per annum"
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

  // 3. Match full INR figures: "₹24,00,000 - ₹36,00,000" or "INR 2,500,000"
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

function detectDomains(title: string, body: string, companyTier?: CompanyTier): DomainTag[] {
  const combined = `${title} ${body.slice(0, 1500)}`;
  const domains: DomainTag[] = [];

  if (/\b(llm|genai|generative ai|agentic|rag\b|foundation model|post-?training|prompt|nlp|natural language|multimodal|speech|voice|audio)\b/i.test(combined)) {
    domains.push("LLM & GenAI");
  }
  if (/\b(machine learning|deep learning|applied ai|applied scientist|ml engineer|ai engineer|ai specialist|recommendation|ranking)\b/i.test(combined)) {
    domains.push("Applied AI / ML");
  }
  if (/\b(ai infrastructure|ai systems|ai compute|gpu|cuda|triton|kernel|inference|distributed training|flash|hpc|cluster)\b/i.test(combined)) {
    domains.push("AI Infrastructure & Systems");
  }
  if (/\b(computer vision|robotics|autonomous|perception|lidar|slam|control systems|sensor fusion|3d vision)\b/i.test(combined)) {
    domains.push("Computer Vision & Robotics");
  }
  if (
    companyTier === "AI Silicon & EE" ||
    /\b(silicon|asic|rtl|fpga|vlsi|verilog|systemverilog|hardware|embedded ai|edge ai|dsp|signal processing|accelerator|soc\b|compiler)\b/i.test(
      title
    )
  ) {
    domains.push("AI Silicon & Hardware (EE)");
  }
  if (/\b(data scientist|research scientist|research engineer|evaluations|applied research|statistics)\b/i.test(combined)) {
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

  if (domains.length === 0) {
    domains.push("Applied AI / ML");
  }
  return domains.slice(0, 3);
}

function buildSnippet(plain: string, title: string, company: string): string {
  if (!plain || plain.length < 40) {
    return `${title} at ${company} in India — click Apply / View JD for complete role requirements and team details.`;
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
 * Classifies and filters a raw ATS/aggregator posting against all user requirements:
 * - India location
 * - Technical AI/ML / CSE / EE Masters-relevant domain
 * - Full-Time New Grad / Early-Career OR AI/ML Internship (plus optional mid-level up to 5y)
 * - Base fixed salary > 20 LPA (explicitly verified >= 20 LPA OR curated Tier-1 >20 LPA employer)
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

  // 2. Reject non-technical roles
  if (NON_TECH_TITLE_RE.test(title)) return null;

  // 3. Reject executive / principal / staff / manager roles
  if (EXEC_OR_VERY_SENIOR_TITLE_RE.test(title)) return null;

  const plainBody = raw.descriptionPlain
    ? raw.descriptionPlain.replace(/\s+/g, " ").trim()
    : raw.descriptionHtml
      ? stripHtml(raw.descriptionHtml)
      : "";

  const companyConfig = raw.companyConfig;
  const isAiOrSiliconOrQuantCompany =
    companyConfig?.tier === "Frontier AI" ||
    companyConfig?.tier === "AI Silicon & EE" ||
    companyConfig?.tier === "Quant / HFT";

  // 4. Verify AI/ML or EE/AI-adjacent relevance
  const titleMatchesAiMl = STRONG_AIML_TITLE_RE.test(title);
  if (!titleMatchesAiMl && NON_AIML_SWE_TITLE_RE.test(title)) {
    return null;
  }
  const isLabTechRole = isAiOrSiliconOrQuantCompany && LAB_GENERAL_TECH_TITLE_RE.test(title);
  const bodyHasStrongAiMl = STRONG_AIML_BODY_RE.test(plainBody.slice(0, 2200));

  if (!titleMatchesAiMl && !isLabTechRole) {
    // Allow general grad/intern roles at non-lab companies ONLY if department explicitly mentions AI/ML/Data Science
    const deptMatches = raw.department ? /\b(ai\b|ml\b|machine learning|data science|research|deep learning|llm|genai|robotics|autonomous|silicon|hardware)\b/i.test(raw.department) : false;
    const isGradOrIntern = INTERN_TITLE_RE.test(title) || NEW_GRAD_TITLE_RE.test(title);
    if (!(deptMatches && (isGradOrIntern || bodyHasStrongAiMl))) {
      return null;
    }
  }

  // 5. Role type & experience level
  const isIntern = INTERN_TITLE_RE.test(title);
  const roleType: RoleType = isIntern ? "internship" : "full-time";
  const { minYears, maxYears } = extractYearsOfExperience(`${title} ${plainBody.slice(0, 4000)}`);

  // Hard reject full-time jobs explicitly requiring 6+ years of experience (not for Masters grads)
  if (!isIntern && minYears !== null && minYears >= 6) {
    return null;
  }

  let experienceLevel: ExperienceLevel;
  if (isIntern) {
    experienceLevel = "intern";
  } else if (
    NEW_GRAD_TITLE_RE.test(title) ||
    (minYears !== null && minYears <= 2 && !SENIOR_TITLE_RE.test(title))
  ) {
    experienceLevel = "new-grad";
  } else if (SENIOR_TITLE_RE.test(title) || (minYears !== null && minYears >= 4)) {
    experienceLevel = "mid-level";
  } else {
    experienceLevel = "early-career";
  }

  // 6. Compensation > 20 LPA Gate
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
  if (!isIntern && salary.minLpa !== null && (salary.minLpa >= 20 || (salary.maxLpa !== null && salary.maxLpa >= 20))) {
    compStatus = "verified_20plus";
  } else if (isIntern && isTier1Company) {
    compStatus = "intern_tier1";
  } else if (!isIntern && isTier1Company) {
    compStatus = "tier1_est_20plus";
  } else {
    // Unknown company without stated >=20 LPA compensation -> exclude
    return null;
  }

  const estimatedBandLpa = isIntern
    ? companyConfig?.estimatedStipend || "₹1.0–1.8L/mo stipend (est.)"
    : salary.raw
      ? salary.raw
      : companyConfig?.estimatedBaseLpa || "₹22–40 LPA base (est.)";

  // 7. CSE / EE Degree Fit & Masters Signal
  const fullText = `${title} ${raw.department || ""} ${plainBody.slice(0, 3000)}`;
  const hasEe = EE_SIGNAL_RE.test(fullText) || Boolean(companyConfig?.eeStrong);
  const hasCse = CSE_SIGNAL_RE.test(fullText) || titleMatchesAiMl;

  let degreeFit: DegreeFit = "CSE/EE";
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
    /\b(research|scientist|ml\b|machine learning|deep learning|silicon|quant)\b/i.test(title);

  // 8. Domains & Skills
  const domains = detectDomains(title, plainBody, companyConfig?.tier);
  const skills = SKILLS_DICTIONARY.filter((s) => s.pattern.test(fullText))
    .map((s) => s.label)
    .slice(0, 6);

  // 9. Match Score (0–100) tuned for Masters CSE/EE AI/ML > 20 LPA
  let score = 55;
  if (titleMatchesAiMl) score += 12;
  if (experienceLevel === "new-grad" || experienceLevel === "intern") score += 14;
  else if (experienceLevel === "early-career") score += 8;
  if (mastersFriendly) score += 7;
  if (compStatus === "verified_20plus") score += 8;
  if (companyConfig?.tier === "Frontier AI" || companyConfig?.tier === "Quant / HFT") score += 6;
  if (degreeFit === "CSE/EE" || degreeFit === "EE") score += 4;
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
