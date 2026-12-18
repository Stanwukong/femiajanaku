"use client";

import { useSyncExternalStore } from "react";
import { isSoundEnabled, subscribeSound } from "@/lib/sound";

/** Whether interface sounds are on. Always false during server render. */
export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribeSound, isSoundEnabled, () => false);
}
