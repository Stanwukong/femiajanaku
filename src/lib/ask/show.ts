/*
 * The Ask model can end an answer with "SHOW: slug, slug" to point at project
 * cards on the page. These helpers keep that line out of what the visitor reads.
 */

const SHOW_LINE = /\n*\s*SHOW:\s*([^\n]*)\s*$/;
// While streaming, a half-written SHOW line on its own line ("\nSH", "\nSHOW: ap").
const PARTIAL = /\n+\s*S(?:H(?:O(?:W(?::[^\n]*)?)?)?)?\s*$/;

/** Splits a finished answer into what to show and the project slugs it named. */
export function splitShow(text: string): { body: string; show: string[] } {
  const m = text.match(SHOW_LINE);
  if (!m) return { body: text.trim(), show: [] };
  const show = m[1]
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z0-9-]+$/.test(s))
    .slice(0, 3);
  return { body: text.slice(0, m.index).trim(), show };
}

/** What to render while the answer is still streaming. */
export function visibleWhileStreaming(text: string): string {
  return text.replace(SHOW_LINE, "").replace(PARTIAL, "").trim();
}

export const paragraphsOf = (text: string) => text.trim().split(/\n{2,}/).filter(Boolean);
