import { PROJECTS } from "@/data/projects";
import { TIMELINE } from "@/data/experience";
import { SKILLS } from "@/data/skills";

/*
 * Role fit check, scripted version. It reads a pasted job description, picks
 * out the skills it mentions, and looks each one up in the same data the site
 * renders (projects, roles, skills). Every match links to its evidence, and
 * skills with no evidence are listed as gaps rather than hidden.
 *
 * TODO(femi): this is keyword matching. Phase 4b swaps in a model that reads the
 * CV, keeping this output shape so the panel does not change.
 */

export interface Evidence {
  label: string;
  href: string;
}

export interface FitMatch {
  skill: string;
  evidence: Evidence[];
}

export interface FitResult {
  matches: FitMatch[];
  gaps: string[];
  /** Years the posting asks for, if it says. */
  yearsAsked: number | null;
  /** True when the posting gave nothing we could read. */
  empty: boolean;
}

export const YEARS_OF_EXPERIENCE = 4;

/** Skills Femi can point to. `re` runs against the job description and against his own data. */
const KNOWN: { skill: string; re: RegExp }[] = [
  { skill: "TypeScript", re: /\btypescript\b|\bts\b/i },
  { skill: "JavaScript", re: /\bjavascript\b|\bes6\b|\becmascript\b/i },
  { skill: "React Native", re: /\breact[\s-]?native\b/i },
  { skill: "React", re: /\breact(?:\.js|js)?\b(?![\s-]?native)/i },
  { skill: "Next.js", re: /\bnext(?:\.js|js)\b/i },
  { skill: "Node.js", re: /\bnode(?:\.js|js)?\b/i },
  { skill: "Express", re: /\bexpress(?:\.js|js)?\b/i },
  { skill: "NestJS", re: /\bnest(?:\.js|js)\b/i },
  { skill: "Python", re: /\bpython\b/i },
  { skill: "FastAPI", re: /\bfastapi\b/i },
  { skill: "REST APIs", re: /\brest(?:ful)?\b|\bapi design\b/i },
  { skill: "GraphQL", re: /\bgraphql\b/i },
  { skill: "WebSockets", re: /\bwebsockets?\b|\breal[\s-]?time\b/i },
  { skill: "PostgreSQL", re: /\bpostgres(?:ql)?\b/i },
  { skill: "MongoDB", re: /\bmongo(?:db)?\b/i },
  { skill: "Redis", re: /\bredis\b/i },
  { skill: "SQL", re: /\bsql\b/i },
  { skill: "AWS", re: /\baws\b|\bamazon web services\b|\blambda\b|\bec2\b/i },
  { skill: "Docker", re: /\bdocker\b|\bcontainers?\b/i },
  { skill: "Kubernetes", re: /\bkubernetes\b|\bk8s\b/i },
  { skill: "CI/CD", re: /\bci\s*\/\s*cd\b|\bgithub actions\b|\bcontinuous (?:integration|delivery|deployment)\b/i },
  { skill: "Tailwind CSS", re: /\btailwind\b/i },
  { skill: "LLMs", re: /\bllms?\b|\blarge language models?\b|\bopenai\b|\banthropic\b|\bclaude\b|\bgpt\b|\bgenai\b|\bgenerative ai\b/i },
  { skill: "AI agents", re: /\bagents?\b|\bagentic\b|\btool[\s-]?use\b/i },
  { skill: "RAG", re: /\brag\b|\bretrieval[\s-]augmented\b/i },
  { skill: "Vector databases", re: /\bvector\b|\bpgvector\b|\bpinecone\b|\bembeddings?\b/i },
  { skill: "LangChain", re: /\blangchain\b|\blanggraph\b/i },
  { skill: "MCP", re: /\bmcp\b|\bmodel context protocol\b/i },
  { skill: "Computer vision", re: /\bcomputer vision\b|\bopencv\b|\byolo\b/i },
  { skill: "Machine learning", re: /\bmachine learning\b|\bml\b|\bmodels? training\b/i },
  { skill: "Data pipelines", re: /\bpandas\b|\bnumpy\b|\bdata pipelines?\b|\betl\b/i },
  { skill: "Rust", re: /\brust\b/i },
  { skill: "Electron", re: /\belectron\b/i },
  { skill: "Testing", re: /\bjest\b|\btesting\b|\btdd\b|\bunit tests?\b/i },
  { skill: "Performance", re: /\bperformance\b|\bcore web vitals\b|\blighthouse\b/i },
  { skill: "Accessibility", re: /\baccessibility\b|\ba11y\b|\bwcag\b/i },
  { skill: "Animation", re: /\bgsap\b|\banimations?\b|\bframer motion\b|\bmotion design\b/i },
  { skill: "Monitoring", re: /\bmonitoring\b|\bobservability\b|\blogging\b|\berror tracking\b/i },
  { skill: "Mobile apps", re: /\bmobile apps?\b|\bcross[\s-]platform\b/i },
];

/** Common skills Femi has no evidence for. Listed honestly when a posting asks for them. */
const OTHER: { skill: string; re: RegExp }[] = [
  { skill: "Java", re: /\bjava\b(?!script)/i },
  // Case-sensitive "Go" in a list ("Go, Kafka", "Go or Rust"), so "go live" doesn't count.
  { skill: "Go", re: /\b[Gg]olang\b|\bGo\b(?=\s*[,/;).]|\s+(?:and|or)\b|\s*$)|\bgo (?:developer|engineer|services|backend)\b/m },
  { skill: "C# / .NET", re: /\bc#|\.net\b|\bdotnet\b/i },
  { skill: "Ruby on Rails", re: /\bruby\b|\brails\b/i },
  { skill: "PHP", re: /\bphp\b|\blaravel\b/i },
  { skill: "Vue", re: /\bvue(?:\.js|js)?\b|\bnuxt\b/i },
  { skill: "Angular", re: /\bangular\b/i },
  { skill: "Svelte", re: /\bsvelte(?:kit)?\b/i },
  { skill: "Swift / iOS native", re: /\bswift(?:ui)?\b/i },
  { skill: "Kotlin / Android native", re: /\bkotlin\b|\bjetpack compose\b/i },
  { skill: "Flutter", re: /\bflutter\b|\bdart\b/i },
  { skill: "Django", re: /\bdjango\b/i },
  { skill: "Spring", re: /\bspring boot\b|\bspring\b/i },
  { skill: "Azure", re: /\bazure\b/i },
  { skill: "Google Cloud", re: /\bgcp\b|\bgoogle cloud\b|\bbigquery\b/i },
  { skill: "Terraform", re: /\bterraform\b|\binfrastructure as code\b/i },
  { skill: "Kafka", re: /\bkafka\b/i },
  { skill: "Spark", re: /\bspark\b|\bdatabricks\b/i },
  { skill: "Snowflake", re: /\bsnowflake\b/i },
  { skill: "Scala", re: /\bscala\b/i },
  { skill: "Elixir", re: /\belixir\b/i },
  { skill: "C++", re: /\bc\+\+/i },
  { skill: "Solidity", re: /\bsolidity\b|\bsmart contracts?\b/i },
];

interface Source {
  text: string;
  evidence: Evidence;
}

/** Everything on the site that can count as evidence, flattened to searchable text. */
function sources(): Source[] {
  const roles: Source[] = TIMELINE.map((role) => ({
    text: [role.title, role.description, ...(role.technologies ?? [])].join(" "),
    evidence: { label: `${role.title} at ${role.company}`, href: "/#about" },
  }));
  const projects: Source[] = PROJECTS.map((project) => ({
    text: [
      project.description,
      project.longDescription ?? "",
      ...project.stack,
      ...project.tags,
    ].join(" "),
    evidence: { label: project.name, href: `/projects/${project.slug}` },
  }));
  const skills: Source = {
    text: SKILLS.map((s) => s.name).join(" "),
    evidence: { label: "Listed on his CV", href: "/resume" },
  };
  // Projects first: a case study is better evidence than a line on a CV.
  return [...projects, ...roles, skills];
}

export function checkRoleFit(jobDescription: string): FitResult {
  const jd = jobDescription.slice(0, 20_000);
  const all = sources();
  const corpus = all.map((s) => s.text).join(" ");

  const matches: FitMatch[] = [];
  const gaps: string[] = [];

  for (const { skill, re } of KNOWN) {
    if (!re.test(jd)) continue;
    const evidence = all.filter((s) => re.test(s.text)).slice(0, 3).map((s) => s.evidence);
    if (evidence.length) matches.push({ skill, evidence });
    else gaps.push(skill);
  }
  for (const { skill, re } of OTHER) {
    if (re.test(jd) && !re.test(corpus)) gaps.push(skill);
  }

  const years = Array.from(jd.matchAll(/(\d{1,2})\s*\+?\s*(?:years|yrs)/gi))
    .map((m) => Number(m[1]))
    .filter((n) => n > 0 && n < 30);
  const yearsAsked = years.length ? Math.max(...years) : null;

  return {
    matches,
    gaps,
    yearsAsked,
    empty: matches.length === 0 && gaps.length === 0,
  };
}
