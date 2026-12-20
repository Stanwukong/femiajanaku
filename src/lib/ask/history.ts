import type { Evidence, FitMatch } from "./roleFit";

/*
 * Answers Claude gave this visitor, kept in their browser. Asking the same
 * question again shows the saved answer instantly (no new request), and the
 * history view lists everything asked so far. Nothing leaves the browser.
 */

const KEY = "ask-history";
const MAX = 25;

export type SavedMode = "ask" | "fit" | "pitch";

export interface SavedAnswer {
  key: string;
  mode: SavedMode;
  question: string;
  paragraphs: string[];
  matches?: FitMatch[];
  links?: Evidence[];
  /** A short preview of the pasted job description, for fit checks. */
  jdPreview?: string;
  /** Project slugs the answer pointed at, for "Show me on the page". */
  show?: string[];
  at: number;
}

function hash(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function keyFor(mode: SavedMode, input: string) {
  return mode === "ask" ? `ask:${normalise(input)}` : `${mode}:${hash(normalise(input))}`;
}

export function readHistory(): SavedAnswer[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedAnswer[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function findAnswer(key: string): SavedAnswer | undefined {
  return readHistory().find((a) => a.key === key);
}

/** Save (or replace) an answer, newest first. Returns the new list. */
export function saveAnswer(answer: SavedAnswer): SavedAnswer[] {
  const list = [answer, ...readHistory().filter((a) => a.key !== answer.key)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage full or blocked: the answer still shows, it just isn't kept
  }
  return list;
}

export function clearHistory() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to do
  }
}

export function ago(at: number) {
  const mins = Math.round((Date.now() - at) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
