"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const MAX_SAMPLES = 24;
const HOVER_EVERY_MS = 1200;

/**
 * Times one request from this browser to the site. `no-cors` gives an opaque
 * response we can't read, which is fine: only the round trip is measured.
 * Returns null when the site can't be reached (offline, blocked, down).
 */
async function ping(url: string): Promise<number | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  const start = performance.now();
  try {
    await fetch(url, { method: "HEAD", mode: "no-cors", cache: "no-store", signal: ctrl.signal });
    return Math.round(performance.now() - start);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function Trace({ samples }: { samples: number[] }) {
  if (samples.length < 2) {
    return <span className="block h-full w-full border-b border-dashed border-border" aria-hidden="true" />;
  }
  const max = Math.max(...samples) * 1.15;
  const min = Math.min(...samples) * 0.85;
  const span = Math.max(1, max - min);
  const step = 100 / (MAX_SAMPLES - 1);
  const offset = MAX_SAMPLES - samples.length;
  const points = samples
    .map((s, i) => `${((offset + i) * step).toFixed(2)},${(22 - ((s - min) / span) * 20).toFixed(2)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * A datasheet's live line for a hosted project: a status light, the round trip
 * from the visitor's browser to the live site, and a trace. It pings twice when
 * the card first scrolls into view (the second, warm number is the one shown),
 * then keeps sampling only while the card is hovered or focused, so the trace
 * draws itself like a scope. Skipped entirely when the visitor asks to save data.
 */
export function LiveReadout({ url, name }: { url: string; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [samples, setSamples] = useState<number[]>([]);
  const [state, setState] = useState<"idle" | "up" | "down">("idle");
  const busy = useRef(false);

  const sample = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const ms = await ping(url);
    busy.current = false;
    if (ms === null) {
      setState((s) => (s === "up" ? s : "down"));
      return;
    }
    setState("up");
    setSamples((prev) => [...prev, ms].slice(-MAX_SAMPLES));
  }, [url]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;

    let hoverTimer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        // The first request pays for DNS and TLS; the second is the real round trip.
        sample().then(() => setTimeout(sample, 400));
      },
      { threshold: 0.4 },
    );
    io.observe(el);

    const card = el.closest("article") ?? el;
    const start = () => {
      if (hoverTimer) return;
      sample();
      hoverTimer = setInterval(sample, HOVER_EVERY_MS);
    };
    const stop = () => {
      clearInterval(hoverTimer);
      hoverTimer = undefined;
    };
    const onFocusOut = (e: Event) => {
      if (!card.contains((e as FocusEvent).relatedTarget as Node)) stop();
    };
    card.addEventListener("pointerenter", start);
    card.addEventListener("pointerleave", stop);
    card.addEventListener("focusin", start);
    card.addEventListener("focusout", onFocusOut);
    return () => {
      io.disconnect();
      stop();
      card.removeEventListener("pointerenter", start);
      card.removeEventListener("pointerleave", stop);
      card.removeEventListener("focusin", start);
      card.removeEventListener("focusout", onFocusOut);
    };
  }, [sample]);

  const last = samples.at(-1);
  const label =
    state === "up" && last !== undefined
      ? `${name} is up, ${last} ms from your browser`
      : state === "down"
        ? `Couldn't reach ${name} from your browser`
        : `Checking ${name}`;

  return (
    <div ref={ref} className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-wider">
      {/* Not a live region: a ping every second would be read out every second. */}
      <span className="sr-only">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            state === "up" ? "bg-emerald-500" : state === "down" ? "bg-muted-foreground/50" : "bg-amber-400 motion-safe:animate-pulse",
          )}
          aria-hidden="true"
        />
        <span>{state === "up" ? "Live" : state === "down" ? "No signal" : "Ping"}</span>
      </span>
      <span className={cn("h-6 min-w-0 flex-1", state === "up" ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
        <Trace samples={samples} />
      </span>
      <span className="w-[8.5rem] shrink-0 text-right tabular-nums text-muted-foreground" aria-hidden="true">
        {last !== undefined ? `${last} ms from you` : state === "down" ? "unreachable" : "measuring"}
      </span>
    </div>
  );
}
