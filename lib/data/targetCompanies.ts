/**
 * Static "Companies to Target" data: top-paying companies by role family and
 * experience band, India market. Zero AI tokens, no hallucinated salaries.
 *
 * Pay figures are BANDS (base + typical stock/bonus, INR lakhs/yr) sourced
 * from public compensation data (levels.fyi-style) as of mid-2026.
 * REVIEW QUARTERLY — update bands, don't add precision they can't carry.
 */

export type RoleFamily = 'swe' | 'data' | 'devops' | 'qa' | 'product';
export type ExpBand = '0-2' | '2-5' | '5-9' | '9+';

export interface TargetCompany {
  company: string;
  level: string;
  pay: string; // e.g. '₹35–58 LPA'
}

/** Company → website domain, for logo rendering via favicon service. */
const DOMAINS: Record<string, string> = {
  Google: 'google.com',
  Amazon: 'amazon.com',
  Microsoft: 'microsoft.com',
  Meta: 'meta.com',
  Apple: 'apple.com',
  Netflix: 'netflix.com',
  Uber: 'uber.com',
  Stripe: 'stripe.com',
  Atlassian: 'atlassian.com',
  Databricks: 'databricks.com',
  Flipkart: 'flipkart.com',
  CRED: 'cred.club',
  Razorpay: 'razorpay.com',
  PhonePe: 'phonepe.com',
  Zerodha: 'zerodha.com',
  Zoho: 'zoho.com',
  Swiggy: 'swiggy.com',
  Zomato: 'zomato.com',
  Meesho: 'meesho.com',
  Groww: 'groww.in',
  Freshworks: 'freshworks.com',
  Paytm: 'paytm.com',
};

export function companyDomain(name: string): string | null {
  return DOMAINS[name] ?? null;
}

/** Known career-site URLs for popular companies. */
const CAREER_URLS: Record<string, string> = {
  Google: 'https://www.google.com/about/careers/applications/',
  Amazon: 'https://www.amazon.jobs/',
  Microsoft: 'https://careers.microsoft.com/',
  Meta: 'https://www.metacareers.com/',
  Apple: 'https://jobs.apple.com/',
  Netflix: 'https://jobs.netflix.com/',
  Uber: 'https://www.uber.com/careers/',
  Stripe: 'https://stripe.com/jobs',
  Atlassian: 'https://www.atlassian.com/company/careers',
  Databricks: 'https://www.databricks.com/company/careers',
  Flipkart: 'https://www.flipkartcareers.com/',
  CRED: 'https://careers.cred.club/',
  Razorpay: 'https://razorpay.com/jobs/',
  PhonePe: 'https://www.phonepe.com/careers/',
  Zerodha: 'https://zerodha.com/careers/',
  Zoho: 'https://www.zoho.com/careers.html',
  Swiggy: 'https://careers.swiggy.com/',
  Zomato: 'https://www.zomato.com/careers',
  Meesho: 'https://careers.meesho.com/',
  Groww: 'https://groww.in/careers',
  Freshworks: 'https://www.freshworks.com/company/careers/',
  Paytm: 'https://jobs.paytm.com/',
};

/**
 * Career-site link for a company: known URL when we have one, otherwise a
 * search that lands on their careers page (works for AI-suggested companies
 * in any industry).
 */
export function careerUrl(name: string): string {
  return (
    CAREER_URLS[name] ??
    `https://www.google.com/search?q=${encodeURIComponent(`${name} careers`)}`
  );
}

/** Map a free-text role title to a family. Defaults to 'swe'. */
export function roleFamily(role: string): RoleFamily {
  const r = role.toLowerCase();
  if (/data (engineer|scientist|analyst)|machine learning|ml engineer|ai engineer|analytics/.test(r)) return 'data';
  if (/devops|sre|site reliability|platform engineer|infrastructure|cloud engineer/.test(r)) return 'devops';
  if (/\bqa\b|quality|test engineer|sdet|automation test/.test(r)) return 'qa';
  if (/product manager|program manager|\bpm\b|product owner/.test(r)) return 'product';
  return 'swe';
}

/** Map a free-text years string ("3-4 years") to a band. */
export function expBand(years: string): ExpBand {
  const nums = (years.match(/\d+/g) ?? []).map(Number);
  const y = nums.length ? Math.max(...nums) : 0;
  if (y <= 2) return '0-2';
  if (y <= 5) return '2-5';
  if (y <= 9) return '5-9';
  return '9+';
}

const SWE: Record<ExpBand, TargetCompany[]> = {
  '0-2': [
    { company: 'Google', level: 'L3', pay: '₹28–45 LPA' },
    { company: 'Amazon', level: 'SDE-1', pay: '₹18–30 LPA' },
    { company: 'Microsoft', level: 'SDE', pay: '₹18–30 LPA' },
    { company: 'Uber', level: 'SWE-1', pay: '₹25–40 LPA' },
    { company: 'Flipkart', level: 'SDE-1', pay: '₹18–28 LPA' },
    { company: 'CRED', level: 'Backend Engineer', pay: '₹20–35 LPA' },
    { company: 'Razorpay', level: 'SDE-1', pay: '₹15–25 LPA' },
    { company: 'Atlassian', level: 'P3', pay: '₹25–40 LPA' },
  ],
  '2-5': [
    { company: 'Google', level: 'L4', pay: '₹45–75 LPA' },
    { company: 'Meta', level: 'E4', pay: '₹50–80 LPA' },
    { company: 'Amazon', level: 'SDE-2', pay: '₹35–58 LPA' },
    { company: 'Stripe', level: 'SWE-2', pay: '₹45–70 LPA' },
    { company: 'Uber', level: 'SWE-2', pay: '₹40–65 LPA' },
    { company: 'Atlassian', level: 'P4', pay: '₹40–65 LPA' },
    { company: 'Microsoft', level: 'SDE-2', pay: '₹30–50 LPA' },
    { company: 'Flipkart', level: 'SDE-2', pay: '₹30–50 LPA' },
    { company: 'CRED', level: 'SDE-2', pay: '₹35–55 LPA' },
    { company: 'PhonePe', level: 'SDE-2', pay: '₹30–50 LPA' },
  ],
  '5-9': [
    { company: 'Google', level: 'L5', pay: '₹70–110 LPA' },
    { company: 'Meta', level: 'E5', pay: '₹80–120 LPA' },
    { company: 'Amazon', level: 'SDE-3', pay: '₹60–95 LPA' },
    { company: 'Stripe', level: 'Senior SWE', pay: '₹70–110 LPA' },
    { company: 'Uber', level: 'Senior SWE', pay: '₹65–100 LPA' },
    { company: 'Atlassian', level: 'P5', pay: '₹60–95 LPA' },
    { company: 'Microsoft', level: 'Senior SDE', pay: '₹50–80 LPA' },
    { company: 'Flipkart', level: 'SDE-3', pay: '₹50–80 LPA' },
  ],
  '9+': [
    { company: 'Google', level: 'L6 (Staff)', pay: '₹110–180 LPA' },
    { company: 'Meta', level: 'E6 (Staff)', pay: '₹120–190 LPA' },
    { company: 'Amazon', level: 'Principal SDE', pay: '₹90–150 LPA' },
    { company: 'Uber', level: 'Staff SWE', pay: '₹100–160 LPA' },
    { company: 'Microsoft', level: 'Principal SDE', pay: '₹80–130 LPA' },
    { company: 'Flipkart', level: 'Architect', pay: '₹80–130 LPA' },
  ],
};

const DATA: Record<ExpBand, TargetCompany[]> = {
  '0-2': [
    { company: 'Google', level: 'Data Scientist L3', pay: '₹25–40 LPA' },
    { company: 'Amazon', level: 'Data Engineer 1', pay: '₹16–28 LPA' },
    { company: 'Microsoft', level: 'Data Scientist', pay: '₹18–30 LPA' },
    { company: 'Flipkart', level: 'Data Analyst / DS-1', pay: '₹15–25 LPA' },
    { company: 'PhonePe', level: 'Data Engineer 1', pay: '₹15–28 LPA' },
    { company: 'Swiggy', level: 'DS-1', pay: '₹15–25 LPA' },
  ],
  '2-5': [
    { company: 'Google', level: 'DS / DE L4', pay: '₹40–70 LPA' },
    { company: 'Meta', level: 'DS E4', pay: '₹45–75 LPA' },
    { company: 'Amazon', level: 'Data Engineer 2', pay: '₹30–50 LPA' },
    { company: 'Databricks', level: 'SWE-2 (Data)', pay: '₹45–70 LPA' },
    { company: 'Flipkart', level: 'DS-2', pay: '₹28–45 LPA' },
    { company: 'Uber', level: 'DS-2', pay: '₹35–60 LPA' },
    { company: 'Swiggy', level: 'DS-2', pay: '₹25–40 LPA' },
  ],
  '5-9': [
    { company: 'Google', level: 'DS / DE L5', pay: '₹65–100 LPA' },
    { company: 'Meta', level: 'DS E5', pay: '₹70–110 LPA' },
    { company: 'Amazon', level: 'Senior DE', pay: '₹50–85 LPA' },
    { company: 'Databricks', level: 'Senior SWE (Data)', pay: '₹65–100 LPA' },
    { company: 'Uber', level: 'Senior DS', pay: '₹60–95 LPA' },
    { company: 'Flipkart', level: 'Senior DS', pay: '₹45–70 LPA' },
  ],
  '9+': [
    { company: 'Google', level: 'Staff DS/DE', pay: '₹100–160 LPA' },
    { company: 'Meta', level: 'Staff DS', pay: '₹110–170 LPA' },
    { company: 'Amazon', level: 'Principal DE', pay: '₹80–130 LPA' },
    { company: 'Uber', level: 'Staff DS', pay: '₹90–140 LPA' },
  ],
};

const DEVOPS: Record<ExpBand, TargetCompany[]> = {
  '0-2': [
    { company: 'Google', level: 'SRE L3', pay: '₹25–42 LPA' },
    { company: 'Amazon', level: 'Systems Dev Engineer 1', pay: '₹16–28 LPA' },
    { company: 'Microsoft', level: 'Service Engineer', pay: '₹15–26 LPA' },
    { company: 'Atlassian', level: 'SRE P3', pay: '₹22–35 LPA' },
    { company: 'Razorpay', level: 'DevOps Engineer 1', pay: '₹12–22 LPA' },
  ],
  '2-5': [
    { company: 'Google', level: 'SRE L4', pay: '₹40–68 LPA' },
    { company: 'Amazon', level: 'SysDE-2', pay: '₹30–48 LPA' },
    { company: 'Uber', level: 'SRE-2', pay: '₹35–58 LPA' },
    { company: 'Atlassian', level: 'SRE P4', pay: '₹38–60 LPA' },
    { company: 'PhonePe', level: 'SRE-2', pay: '₹28–45 LPA' },
    { company: 'CRED', level: 'Infra Engineer', pay: '₹30–50 LPA' },
  ],
  '5-9': [
    { company: 'Google', level: 'SRE L5', pay: '₹65–100 LPA' },
    { company: 'Amazon', level: 'Senior SysDE', pay: '₹48–78 LPA' },
    { company: 'Uber', level: 'Senior SRE', pay: '₹58–90 LPA' },
    { company: 'Atlassian', level: 'SRE P5', pay: '₹55–85 LPA' },
    { company: 'Flipkart', level: 'Senior SRE', pay: '₹40–65 LPA' },
  ],
  '9+': [
    { company: 'Google', level: 'Staff SRE', pay: '₹95–150 LPA' },
    { company: 'Amazon', level: 'Principal Engineer', pay: '₹80–130 LPA' },
    { company: 'Uber', level: 'Staff SRE', pay: '₹85–140 LPA' },
  ],
};

const QA: Record<ExpBand, TargetCompany[]> = {
  '0-2': [
    { company: 'Amazon', level: 'QAE-1', pay: '₹12–20 LPA' },
    { company: 'Microsoft', level: 'SDET', pay: '₹14–24 LPA' },
    { company: 'Google', level: 'Test Engineer L3', pay: '₹20–32 LPA' },
    { company: 'Flipkart', level: 'SDET-1', pay: '₹12–20 LPA' },
    { company: 'Razorpay', level: 'QA Engineer', pay: '₹10–18 LPA' },
  ],
  '2-5': [
    { company: 'Google', level: 'SETI L4', pay: '₹35–58 LPA' },
    { company: 'Amazon', level: 'QAE-2 / SDET-2', pay: '₹22–38 LPA' },
    { company: 'Microsoft', level: 'SDET-2', pay: '₹24–40 LPA' },
    { company: 'Flipkart', level: 'SDET-2', pay: '₹20–32 LPA' },
    { company: 'PhonePe', level: 'SDET-2', pay: '₹20–34 LPA' },
  ],
  '5-9': [
    { company: 'Google', level: 'SETI L5', pay: '₹55–85 LPA' },
    { company: 'Amazon', level: 'Senior SDET', pay: '₹35–58 LPA' },
    { company: 'Microsoft', level: 'Senior SDET', pay: '₹38–60 LPA' },
    { company: 'Flipkart', level: 'Senior SDET', pay: '₹30–48 LPA' },
  ],
  '9+': [
    { company: 'Google', level: 'Staff SETI', pay: '₹80–125 LPA' },
    { company: 'Amazon', level: 'Principal QAE', pay: '₹60–95 LPA' },
    { company: 'Microsoft', level: 'Principal SDET', pay: '₹55–90 LPA' },
  ],
};

const PRODUCT: Record<ExpBand, TargetCompany[]> = {
  '0-2': [
    { company: 'Flipkart', level: 'APM', pay: '₹18–28 LPA' },
    { company: 'CRED', level: 'APM', pay: '₹20–32 LPA' },
    { company: 'Razorpay', level: 'APM', pay: '₹16–26 LPA' },
    { company: 'Swiggy', level: 'APM', pay: '₹18–28 LPA' },
  ],
  '2-5': [
    { company: 'Google', level: 'PM L4', pay: '₹50–80 LPA' },
    { company: 'Meta', level: 'PM E4', pay: '₹55–85 LPA' },
    { company: 'Amazon', level: 'PM / PM-T', pay: '₹35–60 LPA' },
    { company: 'Uber', level: 'PM-2', pay: '₹45–70 LPA' },
    { company: 'Flipkart', level: 'PM', pay: '₹30–50 LPA' },
    { company: 'CRED', level: 'PM', pay: '₹35–58 LPA' },
  ],
  '5-9': [
    { company: 'Google', level: 'PM L5', pay: '₹75–115 LPA' },
    { company: 'Meta', level: 'PM E5', pay: '₹85–125 LPA' },
    { company: 'Amazon', level: 'Senior PM-T', pay: '₹55–90 LPA' },
    { company: 'Uber', level: 'Senior PM', pay: '₹70–105 LPA' },
    { company: 'Flipkart', level: 'Senior PM', pay: '₹50–80 LPA' },
  ],
  '9+': [
    { company: 'Google', level: 'Group PM', pay: '₹120–190 LPA' },
    { company: 'Amazon', level: 'Principal PM-T', pay: '₹90–150 LPA' },
    { company: 'Flipkart', level: 'Director of Product', pay: '₹90–150 LPA' },
  ],
};

const TABLE: Record<RoleFamily, Record<ExpBand, TargetCompany[]>> = {
  swe: SWE,
  data: DATA,
  devops: DEVOPS,
  qa: QA,
  product: PRODUCT,
};

/** Companies to target for a role title + experience string. */
export function targetCompaniesFor(role: string, years: string): TargetCompany[] {
  return TABLE[roleFamily(role)][expBand(years)];
}

/** Target-company suggestion chips for the roadmap intake, by role family. */
export function suggestedTargets(role: string): string[] {
  const base = ['Google', 'Amazon', 'Microsoft', 'Meta', 'Uber', 'Atlassian', 'Stripe', 'Flipkart', 'CRED', 'Razorpay', 'PhonePe', 'Zerodha'];
  const fam = roleFamily(role);
  if (fam === 'data') return ['Google', 'Amazon', 'Meta', 'Databricks', 'Uber', 'Flipkart', 'Swiggy', 'PhonePe'];
  if (fam === 'product') return ['Google', 'Meta', 'Amazon', 'Uber', 'Flipkart', 'CRED', 'Swiggy', 'Razorpay'];
  return base;
}
