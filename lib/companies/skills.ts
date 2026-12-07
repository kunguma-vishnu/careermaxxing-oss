/**
 * Deterministic skill normalization and title-token extraction for the
 * paid /companies ("Companies Hiring For You") page. Pure string rules —
 * no AI, no network — mirroring the style of lib/hiring/taxonomy.ts.
 *
 * Two jobs:
 *  1. normalizeSkills(): map the candidate's resume-derived skill strings
 *     (audit `profile.strongest_skills`) onto canonical skill ids so
 *     "Spring Boot" / "spring", "Postgres" / "PostgreSQL", "JS" /
 *     "JavaScript" all count as the same skill.
 *  2. extractTitleSkills(): find which canonical skills a job TITLE
 *     mentions ("Senior Java Developer" → java). Titles are the only
 *     skill signal the hiring-now dataset carries — feeds don't include
 *     descriptions — so a title with no recognizable skill token simply
 *     publishes no skill signal (the scorer renormalizes; it never
 *     penalizes).
 *
 * Single-token aliases match on word boundaries so "go" in "golang" or
 * "sre" inside another word can't false-positive; multi-word phrases match
 * as substrings. Deliberately no bare "go" or "r" aliases — too ambiguous
 * in title text ("Go-To-Market").
 */

export interface SkillDef {
  /** Stable canonical id (kebab-case). */
  id: string;
  /** Human label for tags ("Spring Boot"). */
  label: string;
  /** Lowercase aliases, the label itself is matched too. */
  aliases: string[];
}

export const SKILL_DEFS: SkillDef[] = [
  { id: 'java', label: 'Java', aliases: ['java'] },
  { id: 'python', label: 'Python', aliases: ['python'] },
  { id: 'javascript', label: 'JavaScript', aliases: ['javascript', 'js', 'es6'] },
  { id: 'typescript', label: 'TypeScript', aliases: ['typescript', 'ts'] },
  { id: 'react', label: 'React', aliases: ['react', 'react.js', 'reactjs'] },
  { id: 'react-native', label: 'React Native', aliases: ['react native'] },
  { id: 'nodejs', label: 'Node.js', aliases: ['node.js', 'nodejs', 'node'] },
  { id: 'nextjs', label: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { id: 'angular', label: 'Angular', aliases: ['angular', 'angularjs'] },
  { id: 'vue', label: 'Vue', aliases: ['vue', 'vue.js', 'vuejs'] },
  { id: 'golang', label: 'Go', aliases: ['golang', 'go developer', 'go engineer'] },
  { id: 'ruby', label: 'Ruby', aliases: ['ruby', 'ruby on rails', 'rails'] },
  { id: 'php', label: 'PHP', aliases: ['php', 'laravel'] },
  { id: 'dotnet', label: '.NET / C#', aliases: ['.net', 'dotnet', 'c#', 'csharp', 'asp.net'] },
  { id: 'cpp', label: 'C++', aliases: ['c++', 'cpp'] },
  { id: 'rust', label: 'Rust', aliases: ['rust'] },
  { id: 'kotlin', label: 'Kotlin', aliases: ['kotlin'] },
  { id: 'swift', label: 'Swift', aliases: ['swift'] },
  { id: 'scala', label: 'Scala', aliases: ['scala'] },
  { id: 'spring-boot', label: 'Spring Boot', aliases: ['spring boot', 'spring'] },
  { id: 'django', label: 'Django', aliases: ['django'] },
  { id: 'flask', label: 'Flask', aliases: ['flask'] },
  { id: 'graphql', label: 'GraphQL', aliases: ['graphql'] },
  { id: 'sql', label: 'SQL', aliases: ['sql'] },
  { id: 'postgresql', label: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
  { id: 'mysql', label: 'MySQL', aliases: ['mysql'] },
  { id: 'mongodb', label: 'MongoDB', aliases: ['mongodb', 'mongo'] },
  { id: 'redis', label: 'Redis', aliases: ['redis'] },
  { id: 'elasticsearch', label: 'Elasticsearch', aliases: ['elasticsearch', 'elastic search'] },
  { id: 'kafka', label: 'Kafka', aliases: ['kafka'] },
  { id: 'spark', label: 'Spark', aliases: ['spark', 'apache spark', 'pyspark'] },
  { id: 'hadoop', label: 'Hadoop', aliases: ['hadoop'] },
  { id: 'airflow', label: 'Airflow', aliases: ['airflow'] },
  { id: 'snowflake', label: 'Snowflake', aliases: ['snowflake'] },
  { id: 'databricks', label: 'Databricks', aliases: ['databricks'] },
  { id: 'dbt', label: 'dbt', aliases: ['dbt'] },
  { id: 'etl', label: 'ETL', aliases: ['etl'] },
  { id: 'aws', label: 'AWS', aliases: ['aws', 'amazon web services'] },
  { id: 'azure', label: 'Azure', aliases: ['azure'] },
  { id: 'gcp', label: 'GCP', aliases: ['gcp', 'google cloud'] },
  { id: 'docker', label: 'Docker', aliases: ['docker'] },
  { id: 'kubernetes', label: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { id: 'terraform', label: 'Terraform', aliases: ['terraform'] },
  { id: 'ansible', label: 'Ansible', aliases: ['ansible'] },
  { id: 'jenkins', label: 'Jenkins', aliases: ['jenkins'] },
  { id: 'linux', label: 'Linux', aliases: ['linux'] },
  { id: 'android', label: 'Android', aliases: ['android'] },
  { id: 'ios', label: 'iOS', aliases: ['ios'] },
  { id: 'flutter', label: 'Flutter', aliases: ['flutter'] },
  { id: 'machine-learning', label: 'Machine Learning', aliases: ['machine learning', 'ml'] },
  { id: 'deep-learning', label: 'Deep Learning', aliases: ['deep learning'] },
  { id: 'nlp', label: 'NLP', aliases: ['nlp', 'natural language processing'] },
  { id: 'computer-vision', label: 'Computer Vision', aliases: ['computer vision'] },
  { id: 'tensorflow', label: 'TensorFlow', aliases: ['tensorflow'] },
  { id: 'pytorch', label: 'PyTorch', aliases: ['pytorch'] },
  { id: 'llm', label: 'LLMs / GenAI', aliases: ['llm', 'genai', 'generative ai'] },
  { id: 'selenium', label: 'Selenium', aliases: ['selenium'] },
  { id: 'cypress', label: 'Cypress', aliases: ['cypress'] },
  { id: 'playwright', label: 'Playwright', aliases: ['playwright'] },
  { id: 'appium', label: 'Appium', aliases: ['appium'] },
  { id: 'tableau', label: 'Tableau', aliases: ['tableau'] },
  { id: 'power-bi', label: 'Power BI', aliases: ['power bi', 'powerbi'] },
  { id: 'excel', label: 'Excel', aliases: ['excel'] },
  { id: 'figma', label: 'Figma', aliases: ['figma'] },
  { id: 'sketch', label: 'Sketch', aliases: ['sketch'] },
  { id: 'photoshop', label: 'Photoshop', aliases: ['photoshop'] },
  { id: 'illustrator', label: 'Illustrator', aliases: ['illustrator'] },
  { id: 'seo', label: 'SEO', aliases: ['seo', 'search engine optimization'] },
  { id: 'sem', label: 'SEM / Paid Ads', aliases: ['sem', 'google ads', 'adwords', 'facebook ads', 'meta ads'] },
  { id: 'salesforce', label: 'Salesforce', aliases: ['salesforce'] },
  { id: 'hubspot', label: 'HubSpot', aliases: ['hubspot'] },
  { id: 'sap', label: 'SAP', aliases: ['sap'] },
  { id: 'jira', label: 'Jira', aliases: ['jira'] },
];

const LABEL_BY_ID = new Map(SKILL_DEFS.map((d) => [d.id, d.label]));

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Single tokens bind on non-alphanumeric boundaries; phrases are substrings. */
function aliasPattern(alias: string): RegExp {
  return alias.includes(' ')
    ? new RegExp(escapeRegExp(alias))
    : new RegExp(`(^|[^a-z0-9])${escapeRegExp(alias)}([^a-z0-9]|$)`);
}

const COMPILED: { id: string; patterns: RegExp[] }[] = SKILL_DEFS.map((d) => ({
  id: d.id,
  patterns: d.aliases.map(aliasPattern),
}));

/** Exact-alias lookup for candidate skill strings ("PostgreSQL" → postgresql). */
const ALIAS_TO_ID = new Map<string, string>();
for (const d of SKILL_DEFS) {
  ALIAS_TO_ID.set(d.label.toLowerCase(), d.id);
  for (const a of d.aliases) ALIAS_TO_ID.set(a, d.id);
}

export function skillLabel(id: string): string {
  return LABEL_BY_ID.get(id) ?? id;
}

/**
 * Normalize one candidate skill string to a canonical id. Tries an exact
 * alias match first ("postgres" → postgresql), then a scan for a known
 * alias inside the string ("REST APIs with Spring Boot" → spring-boot).
 * Unknown skills return null — they simply never overlap with title tokens.
 */
export function normalizeSkill(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  const exact = ALIAS_TO_ID.get(s);
  if (exact) return exact;
  for (const { id, patterns } of COMPILED) {
    if (patterns.some((p) => p.test(s))) return id;
  }
  return null;
}

/** Normalize a list of candidate skills to a de-duplicated canonical id set. */
export function normalizeSkills(raw: string[]): Set<string> {
  const out = new Set<string>();
  for (const r of raw) {
    const id = normalizeSkill(r);
    if (id) out.add(id);
  }
  return out;
}

/** Canonical skill ids a job title mentions, in rule order. */
export function extractTitleSkills(title: string): string[] {
  const normalized = title.toLowerCase();
  const out: string[] = [];
  for (const { id, patterns } of COMPILED) {
    if (patterns.some((p) => p.test(normalized))) out.push(id);
  }
  return out;
}
