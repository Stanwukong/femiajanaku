import { SITE } from "@/data/site";
import type { Evidence } from "./roleFit";

/*
 * Scripted answers for the hero command bar. Each answer lists the "agent
 * steps" shown above it, then the text, then any links. Free-text questions are
 * routed by keyword; anything unrecognised gets an honest fallback.
 *
 * These are now the fallback: /api/ask answers with Claude, and the panel
 * uses these only when the model isn't available.
 * TODO(femi): review every answer below.
 */

export interface Answer {
  steps: string[];
  text: string[];
  links?: Evidence[];
}

export type PresetId = "what" | "best" | "ai" | "stack" | "available" | "fit";

export const PRESETS: { id: PresetId; question: string }[] = [
  { id: "what", question: "What does Femi do?" },
  { id: "best", question: "Best project?" },
  { id: "fit", question: "Is he a fit for my role?" },
  { id: "ai", question: "What AI work has he done?" },
  { id: "available", question: "Is he open to work?" },
];

const ANSWERS: Record<Exclude<PresetId, "fit">, Answer> = {
  what: {
    steps: ["read_cv"],
    text: [
      "Femi is a fullstack and AI engineer in Lagos. He builds web apps end to end and the systems behind them, and these days a lot of that involves LLMs and agents.",
      "Right now he builds client products at Bles Software, runs Apperio, the error tracker he founded, and studies at Miva.",
    ],
    links: [{ label: "Read the CV", href: "/resume" }],
  },
  best: {
    steps: ["search_projects", "rank_by_impact"],
    text: [
      "Probably Apperio. It ties every bug to the commit and deploy that caused it, and it handles 500,000+ events a month at 99.9% uptime. He designed it, built it and runs it.",
      "For systems work, look at FootballSeer: a Python pipeline that refits its models every day and publishes each prediction before kick-off, with the full track record in public.",
    ],
    links: [
      { label: "Apperio case study", href: "/projects/apperio" },
      { label: "FootballSeer case study", href: "/projects/footballseer" },
    ],
  },
  ai: {
    steps: ["search_projects", "read_cv"],
    text: [
      "At Bles he built MatchAI, a dating app where an LLM sits between matched people and helps the conversation along, and Cerebro, a computer vision system that spots and records suspicious activity.",
      "Apperio explains errors in plain language with the Claude API, and Cay, his Dynamic Island for Windows, shows Claude Code runs live. He also builds RAG pipelines, tool-using agents and MCP servers.",
    ],
    links: [
      { label: "MatchAI", href: "/projects/matchai" },
      { label: "Cerebro", href: "/projects/cerebro" },
      { label: "Cay", href: "/projects/cay" },
    ],
  },
  stack: {
    steps: ["read_cv"],
    text: [
      "Mostly TypeScript: React and Next.js on the front, Node.js on the back, with Python for models and data work. PostgreSQL, MongoDB and Redis for storage, AWS and Docker for running it.",
      "For AI work he uses the OpenAI and Anthropic APIs, LangGraph, pgvector and MCP.",
    ],
    links: [{ label: "Full skills list on the CV", href: "/resume" }],
  },
  available: {
    steps: ["check_status"],
    text: [
      "Yes. He's available for contract work: AI systems, product builds and frontend performance, remote from Lagos.",
      `Email is quickest: ${SITE.email}. You can also book a call.`,
    ],
    links: [
      { label: "Email Femi", href: `mailto:${SITE.email}` },
      { label: "Book a call", href: SITE.calUrl },
    ],
  },
};

export function presetAnswer(id: Exclude<PresetId, "fit">): Answer {
  return ANSWERS[id];
}

const ROUTES: { id: PresetId; re: RegExp }[] = [
  { id: "fit", re: /\bfit\b|\brole\b|\bjob\b|\bhire\b|\bhiring\b|\bposition\b|\bjd\b/i },
  { id: "available", re: /\bavailab|\bopen to\b|\bcontact\b|\breach\b|\bemail\b|\bcall\b|\bwork with\b/i },
  { id: "ai", re: /\bai\b|\bllm|\bagent|\bml\b|\bmachine learning\b|\bgpt\b|\bclaude\b|\brag\b/i },
  { id: "best", re: /\bbest\b|\bproud|\bfavou?rite\b|\bproject|\bbuilt\b|\bportfolio\b/i },
  { id: "stack", re: /\bstack\b|\btech\b|\blanguages?\b|\bframeworks?\b|\btools?\b|\breact\b|\bnode\b|\btypescript\b|\bpython\b/i },
  { id: "what", re: /\bwho\b|\bwhat\b.*\bdo\b|\babout\b|\bbackground\b|\bexperience\b/i },
];

/** Route a typed question to a preset, or null if nothing fits. */
export function routeQuestion(question: string): PresetId | null {
  return ROUTES.find((r) => r.re.test(question))?.id ?? null;
}

export const FALLBACK: Answer = {
  steps: ["search_site"],
  text: [
    "I only have a few answers written so far, and that question isn't one of them. Try one of the questions above, or ask Femi directly. He replies quickly.",
  ],
  links: [{ label: "Email Femi", href: `mailto:${SITE.email}` }],
};
