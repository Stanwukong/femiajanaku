/*
 * The Ask model can end an answer with control lines the visitor never sees:
 *   SHOW: slug, slug   project cards to point at on the page
 *   GAP: topic         the profile couldn't answer this (Femi gets an email)
 * These helpers keep them out of the text.
 */

const TAIL = /(?:\n+[ \t]*(?:SHOW|GAP):[^\n]*)+\s*$/;
// While streaming, a half-written control line on its own line ("\nSH", "\nGAP: wh").
const PARTIAL = /\n+[ \t]*(?:S(?:H(?:O(?:W(?::[^\n]*)?)?)?)?|G(?:A(?:P(?::[^\n]*)?)?)?)\s*$/;

/** Splits a finished answer into the visible text, the projects it named, and any gap. */
export function splitShow(text: string): { body: string; show: string[]; gap: string | null } {
  const m = text.match(TAIL);
  if (!m) return { body: text.trim(), show: [], gap: null };
  const tail = m[0];
  const showLine = tail.match(/SHOW:([^\n]*)/)?.[1] ?? "";
  const show = showLine
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z0-9-]+$/.test(s))
    .slice(0, 3);
  const gap = tail.match(/GAP:([^\n]*)/)?.[1].trim() || null;
  return { body: text.slice(0, m.index).trim(), show, gap };
}

/** What to render while the answer is still streaming. */
export function visibleWhileStreaming(text: string): string {
  return text.replace(TAIL, "").replace(PARTIAL, "").trim();
}

export const paragraphsOf = (text: string) => text.trim().split(/\n{2,}/).filter(Boolean);
