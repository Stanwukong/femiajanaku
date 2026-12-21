"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Check, X as XIcon } from "lucide-react";
import { islandStatus } from "@/lib/island-bus";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { Match, Outcome } from "@/lib/footballseer";

const STORE = "footballseer-call";
const SETTLE_AFTER_MS = 2.5 * 3_600_000; // kick-off plus two and a half hours

interface Call {
  id: string;
  home: string;
  away: string;
  kickoff: string;
  call: Outcome;
  pick: Outcome;
}

interface Verdict extends Call {
  score: [number, number];
}

function readCall(): Call | null {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as Call) : null;
  } catch {
    return null;
  }
}
function writeCall(call: Call | null) {
  try {
    if (call) localStorage.setItem(STORE, JSON.stringify(call));
    else localStorage.removeItem(STORE);
  } catch {
    // private mode: the call just isn't remembered
  }
}

const outcomeOf = ([h, a]: [number, number]): Outcome => (h > a ? "1" : h < a ? "2" : "X");
const label = (o: Outcome, m: { home: string; away: string }) => (o === "1" ? m.home : o === "2" ? m.away : "Draw");
const pct = (n: number) => `${Math.round(n * 100)}%`;

function when(iso: string) {
  const d = new Date(iso);
  const tz = "Africa/Lagos";
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: tz });
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const time = d
    .toLocaleTimeString("en-GB", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true })
    .replace(":00", "")
    .replace(" ", "");
  if (day(d) === day(today)) return `today ${time}`;
  if (day(d) === day(tomorrow)) return `tomorrow ${time}`;
  return `${d.toLocaleDateString("en-GB", { timeZone: tz, weekday: "short" })} ${time}`;
}

/**
 * One upcoming match and FootballSeer's pick, live proof on the FootballSeer card. Open it (hover,
 * focus or tap) to see win, draw and loss chances and make your own call. The
 * call stays in this browser, and on a later visit the chip says how it went.
 */
export function MatchChip({ className }: { className?: string }) {
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [call, setCall] = useState<Call | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const panelId = useId();

  useEffect(() => {
    let alive = true;
    const stored = readCall();
    setCall(stored);

    fetch("/api/match")
      .then((r) => r.json())
      .then((d: { match: Match | null }) => alive && setMatch(d.match))
      .catch(() => alive && setMatch(null));

    if (stored && Date.now() > new Date(stored.kickoff).getTime() + SETTLE_AFTER_MS) {
      fetch(`/api/match?check=${encodeURIComponent(stored.id)}`)
        .then((r) => r.json())
        .then((d: { score: [number, number] | null }) => {
          if (alive && d.score) setVerdict({ ...stored, score: d.score });
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, []);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  const makeCall = (o: Outcome) => {
    if (!match) return;
    const next: Call = { id: match.id, home: match.home, away: match.away, kickoff: match.kickoff, call: o, pick: match.pick };
    writeCall(next);
    setCall(next);
    setVerdict(null);
    playSound("tick");
    islandStatus({ id: "call", text: `Your call: ${label(o, match)}`, icon: "check", ttl: 1800, announce: true });
  };

  // Hover opens it on mouse and trackpad; touch and keyboard use the button.
  const fine = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const onEnter = () => {
    if (!fine()) return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(true), 120);
  };
  const onLeave = () => {
    if (!fine()) return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(false), 200);
  };

  const myCall = call && match && call.id === match.id ? call.call : null;
  const modelRight = verdict ? outcomeOf(verdict.score) === verdict.pick : false;
  const youRight = verdict ? outcomeOf(verdict.score) === verdict.call : false;

  let text: React.ReactNode;
  if (match === undefined) text = <span className="invisible">Loading the next match</span>;
  else if (verdict)
    text = (
      <>
        Your call on {verdict.home} vs {verdict.away} was{" "}
        <strong className={cn("font-semibold", youRight ? "text-emerald-600 dark:text-emerald-400" : "text-foreground")}>
          {youRight ? "right" : "wrong"}
        </strong>{" "}
        ({verdict.score.join("-")})
      </>
    );
  else if (match)
    text = (
      <>
        {match.home} vs {match.away}
        {/* On phones the date and "model says" live in the popover, so the pick stays visible. */}
        <span className="hidden sm:inline">, {when(match.kickoff)}</span>
        <span className="text-muted-foreground">
          {" "}
          · <span className="hidden sm:inline">model says </span>
        </span>
        <span className="font-semibold">
          {label(match.pick, match)} {pct(match.p[match.pick])}
        </span>
      </>
    );
  else text = <>FootballSeer has no matches lined up right now</>;

  return (
    <div ref={wrapRef} className={cn("relative h-9", className)} onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <button
        ref={buttonRef}
        type="button"
        disabled={!match && !verdict}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        data-island-status={match ? `${match.home} vs ${match.away}` : undefined}
        className="inline-flex h-9 max-w-full items-center gap-2 rounded-full border border-border bg-card/80 pl-1.5 pr-3.5 text-left text-sm backdrop-blur-sm transition-colors duration-150 hover:border-foreground/20 focus-ring disabled:cursor-default"
      >
        <span
          aria-hidden="true"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-[13px]"
        >
          ⚽
        </span>
        <span className="truncate">{text}</span>
      </button>

      {open && (match || verdict) && (
        <div
          id={panelId}
          role="region"
          aria-label="Match prediction"
          className="absolute left-0 top-11 z-30 w-[min(20rem,calc(100vw-2rem))] origin-top-left rounded-2xl border border-border bg-card p-4 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-200"
        >
          {verdict && (
            <div className="mb-4 rounded-xl bg-muted/60 p-3 text-sm">
              <p>
                {verdict.home} {verdict.score[0]}-{verdict.score[1]} {verdict.away}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                {youRight ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <XIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                You said {label(verdict.call, verdict)}. The model said {label(verdict.pick, verdict)}
                {modelRight ? ", and got it." : ", and missed."}
              </p>
            </div>
          )}

          {match && (
            <>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">{match.league}</p>
              <p className="mt-0.5 font-display font-semibold">
                {match.home} vs {match.away}
              </p>
              <p className="text-xs text-muted-foreground">Kick-off {when(match.kickoff)}, Lagos time</p>

              <ul className="mt-4 space-y-2" aria-label="FootballSeer's chances">
                {(["1", "X", "2"] as Outcome[]).map((o) => (
                  <li key={o} className="text-sm">
                    <div className="flex justify-between">
                      <span className={cn(o === match.pick && "font-semibold")}>{label(o, match)}</span>
                      <span className="tabular-nums text-muted-foreground">{pct(match.p[o])}</span>
                    </div>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <span
                        className={cn(
                          "block h-full origin-left rounded-full motion-safe:animate-in motion-safe:slide-in-from-left-full motion-safe:duration-500",
                          o === match.pick ? "bg-emerald-500" : "bg-foreground/30",
                        )}
                        style={{ width: pct(match.p[o]) }}
                      />
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-4 text-sm font-medium">{myCall ? "Your call is in. Change it?" : "What's your call?"}</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="Make your call">
                {(["1", "X", "2"] as Outcome[]).map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={myCall === o}
                    onClick={() => makeCall(o)}
                    className={cn(
                      "truncate rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors duration-150 focus-ring",
                      myCall === o
                        ? "border-transparent bg-foreground text-background"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    {label(o, match)}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Saved in this browser only. Come back after the match to see how you did.{" "}
                <a
                  href="https://see-ball.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-accent focus-ring"
                >
                  FootballSeer
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
