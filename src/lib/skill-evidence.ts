import { PROJECTS } from "@/data/projects";
import { TIMELINE } from "@/data/experience";

/**
 * The core tools, each backed by evidence from the rest of the site: the roles
 * (paid work, from experience.ts) and projects (from projects.ts) that list it
 * in their stack. Nothing here is a self-rating; the counts come from the data.
 * `match` lists the names a tool goes by in those stacks.
 */
export type SkillGroup = "AI" | "Frontend" | "Backend" | "Infra";

interface CoreTool {
  name: string;
  group: SkillGroup;
  match: string[];
}

const CORE: CoreTool[] = [
  { name: "LLM APIs", group: "AI", match: ["Claude API", "LLM APIs", "LLMs"] },
  { name: "Python", group: "AI", match: ["Python", "NumPy", "SciPy", "pandas"] },
  { name: "Computer Vision", group: "AI", match: ["Computer Vision"] },
  { name: "Agents and MCP", group: "AI", match: ["Claude Code", "UI Automation"] },
  { name: "TypeScript", group: "Frontend", match: ["TypeScript"] },
  { name: "React", group: "Frontend", match: ["React"] },
  { name: "Next.js", group: "Frontend", match: ["Next.js"] },
  { name: "Tailwind CSS", group: "Frontend", match: ["Tailwind CSS", "Tailwind"] },
  { name: "React Native", group: "Frontend", match: ["React Native"] },
  { name: "Motion", group: "Frontend", match: ["Framer Motion", "GSAP"] },
  { name: "Node.js", group: "Backend", match: ["Node.js"] },
  { name: "Express", group: "Backend", match: ["Express"] },
  { name: "MongoDB", group: "Backend", match: ["MongoDB"] },
  { name: "Redis", group: "Backend", match: ["Redis"] },
  { name: "WebSockets", group: "Backend", match: ["WebSockets"] },
  { name: "Rust and Tauri", group: "Backend", match: ["Rust", "Tauri 2"] },
  { name: "AWS", group: "Infra", match: ["AWS"] },
  { name: "Docker", group: "Infra", match: ["Docker"] },
  { name: "GitHub Actions", group: "Infra", match: ["GitHub Actions"] },
  { name: "Vercel", group: "Infra", match: ["Vercel"] },
];

export interface Evidence {
  kind: "role" | "project";
  label: string;
  href?: string;
  year: number;
}

export interface ToolEvidence {
  name: string;
  group: SkillGroup;
  roles: Evidence[];
  projects: Evidence[];
  since: number;
}

const yearOf = (date: string) => Number(date.match(/\d{4}/)?.[0] ?? new Date().getFullYear());

export const SKILL_GROUPS: SkillGroup[] = ["AI", "Frontend", "Backend", "Infra"];

export function buildToolEvidence(): ToolEvidence[] {
  return CORE.map((tool) => {
    const uses = (stack: string[] = []) => stack.some((s) => tool.match.includes(s));
    const roles: Evidence[] = TIMELINE.filter((r) => uses(r.technologies)).map((r) => ({
      kind: "role",
      label: r.company,
      href: r.href,
      year: yearOf(r.startDate),
    }));
    const projects: Evidence[] = PROJECTS.filter((p) => uses(p.stack)).map((p) => ({
      kind: "project",
      label: p.name,
      href: `/projects/${p.slug}`,
      year: p.year,
    }));
    const years = [...roles, ...projects].map((e) => e.year);
    return {
      name: tool.name,
      group: tool.group,
      roles,
      projects,
      since: years.length ? Math.min(...years) : new Date().getFullYear(),
    };
  })
    .filter((t) => t.roles.length + t.projects.length > 0)
    .sort((a, b) => b.roles.length * 2 + b.projects.length - (a.roles.length * 2 + a.projects.length));
}
