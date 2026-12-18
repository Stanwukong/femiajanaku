"use client";

import { useSyncExternalStore } from "react";
import { islandClear, islandStatus } from "@/lib/island-bus";
import type { NowPlaying, SpotifyStats } from "@/lib/spotify";

/*
 * One shared Spotify state for the whole page: the player section, the
 * island and the "On repeat" folder all read it, so each request runs once.
 * Now playing is polled every 30 seconds while the tab is visible; stats are
 * fetched once per visit (the route caches them for 10 minutes).
 */

const POLL_MS = 30_000;

interface State {
  now: NowPlaying | null;
  stats: SpotifyStats | null;
}

let state: State = { now: null, stats: null };
const listeners = new Set<() => void>();
let started = false;
let timer: ReturnType<typeof setInterval> | undefined;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function announce(now: NowPlaying) {
  if (now.isPlaying && now.title) {
    islandStatus({ id: "music", text: `${now.title} · ${now.artist}`, icon: "music" });
  } else {
    islandClear("music");
  }
}

async function loadNow() {
  if (document.hidden) return;
  try {
    const data: NowPlaying = await (await fetch("/api/now-playing")).json();
    const prev = state.now;
    // Only update when something changed, so the embed doesn't reload.
    if (prev && prev.id === data.id && prev.isPlaying === data.isPlaying) {
      if (data.isPlaying) set({ now: { ...prev, progressMs: data.progressMs, at: data.at } });
      return;
    }
    set({ now: data });
    announce(data);
  } catch {
    // keep the last known state
  }
}

async function loadStats() {
  try {
    set({ stats: await (await fetch("/api/spotify/stats")).json() });
  } catch {
    set({ stats: { recent: [], topTracks: [], topArtists: [] } });
  }
}

function start() {
  if (started) return;
  started = true;
  loadNow();
  loadStats();
  timer = setInterval(loadNow, POLL_MS);
  document.addEventListener("visibilitychange", loadNow);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", loadNow);
      started = false;
    }
  };
}

const server: State = { now: null, stats: null };

export function useSpotify(): State {
  return useSyncExternalStore(subscribe, () => state, () => server);
}
