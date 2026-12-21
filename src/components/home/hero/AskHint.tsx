"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const SEEN_KEY = "ask-hint-seen";

/**
 * A handwritten "click me" with an arrow curving down to the Ask tile. It sits
 * above the tile (absolutely placed, so nothing shifts) and goes away once the
 * panel has been opened, for the rest of that visit. Hidden on phones, where the tile starts a
 * line and there's no free space above it.
 */
export function AskHint({ hidden }: { hidden: boolean }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SEEN_KEY) !== "1") setShow(true);
    } catch {
      setShow(true);
    }
  }, []);

  useEffect(() => {
    if (!hidden || !show) return;
    setShow(false);
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage blocked: it just shows again after a reload.
    }
  }, [hidden, show]);

  if (!show) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute bottom-[calc(100%+6px)] left-[88%] hidden items-end gap-0.5 whitespace-nowrap sm:flex",
        "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-500 motion-safe:delay-700 motion-safe:fill-mode-both"
      )}
    >
      <svg viewBox="0 0 34 26" className="h-[26px] w-[34px] text-accent" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {/* A loose curve from the label down to the tile, ending in an arrowhead. */}
        <path d="M32 6 C 20 2, 8 6, 5 21" />
        <path d="M1.5 16.5 L 5 21.5 L 9.5 17.5" />
      </svg>
      <span className="mb-3 -rotate-6 font-hand text-2xl leading-none text-foreground">click me</span>
    </span>
  );
}
