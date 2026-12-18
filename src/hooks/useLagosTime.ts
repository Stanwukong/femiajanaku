"use client";

import { useSyncExternalStore } from "react";
import { getLagosTime, type LagosTime } from "@/lib/lagos";

/*
 * One shared clock for every component that shows Lagos time. It ticks on the
 * minute boundary, so all readers update together, and it also marks <html>
 * with data-lagos-night so CSS can dim the dot grid after dark.
 */

let current: LagosTime | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function update() {
  const next = getLagosTime();
  if (!current || next.label !== current.label) {
    current = next;
    document.documentElement.toggleAttribute("data-lagos-night", next.period === "night");
    listeners.forEach((l) => l());
  }
}

function schedule() {
  const msToNextMinute = 60_000 - (Date.now() % 60_000) + 50;
  timer = setTimeout(() => {
    update();
    schedule();
  }, msToNextMinute);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    update();
    schedule();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => current;
// Render nothing on the server so the markup never disagrees with the client.
const getServerSnapshot = () => null;

/** Lagos time, or null during server render and hydration. */
export function useLagosTime(): LagosTime | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
