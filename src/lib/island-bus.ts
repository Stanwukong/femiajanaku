/*
 * A tiny channel so any part of the page can tell the island what's happening,
 * the way Cay reacts to media and Claude Code runs. Fire-and-forget: if the
 * island hasn't loaded yet, the event is simply missed.
 */

export type IslandIcon = "eye" | "check" | "music";

export interface IslandStatus {
  /** Same id replaces the previous status (e.g. moving between project cards). */
  id: string;
  text: string;
  icon?: IslandIcon;
  /** How long to show it, in ms. Omit to keep it until cleared. */
  ttl?: number;
  /** Read out by screen readers. Keep this for things the visitor did (copy), not hovers. */
  announce?: boolean;
}

export const ISLAND_STATUS_EVENT = "island:status";
export const ISLAND_CLEAR_EVENT = "island:clear";
export const ISLAND_TOGGLE_EVENT = "island:toggle";

export function islandStatus(status: IslandStatus) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<IslandStatus>(ISLAND_STATUS_EVENT, { detail: status }));
}

export function islandClear(id: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(ISLAND_CLEAR_EVENT, { detail: id }));
}

export function toggleIsland() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ISLAND_TOGGLE_EVENT));
}
