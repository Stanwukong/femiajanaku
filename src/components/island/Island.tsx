"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Moon,
  Music,
  Play,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { Ambient } from "./Ambient";
import { Matrix } from "./matrix";
import { GAMES, PREVIEW_COLS, PREVIEW_ROWS } from "./games/registry";
import { useLagosTime } from "@/hooks/useLagosTime";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { playSound } from "@/lib/sound";
import {
  ISLAND_CLEAR_EVENT,
  ISLAND_STATUS_EVENT,
  ISLAND_TOGGLE_EVENT,
  type IslandStatus,
  STANDING_ID,
  getStandingStatus,
} from "@/lib/island-bus";
import { cn } from "@/lib/utils";

const STATUS_ICONS = { eye: Eye, check: Check, music: Music };

/** Four bars bouncing out of step, for "now playing". Still under reduced motion. */
function Waveform({ playing }: { playing: boolean }) {
  return (
    <span className="flex h-3.5 w-3.5 items-end justify-between" aria-hidden="true">
      {[0.55, 1, 0.7, 0.85].map((h, i) => (
        <span
          key={i}
          className={cn("w-[2px] origin-bottom rounded-full bg-emerald-400", playing && "island-wave")}
          style={{ height: `${h * 100}%`, animationDelay: `${i * -0.27}s` }}
        />
      ))}
    </span>
  );
}
const PANEL_ID = "island-panel";

function timeIcon(hour: number) {
  if (hour >= 5 && hour < 9) return Sunrise;
  if (hour >= 9 && hour < 17) return Sun;
  if (hour >= 17 && hour < 20) return Sunset;
  return Moon;
}

function greeting(hour: number) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 21) return "Good evening";
  return "Hello, night owl";
}

function Preview({ index }: { index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const m = new Matrix(ref.current, PREVIEW_COLS, PREVIEW_ROWS, 6);
    GAMES[index].preview(m);
    m.render();
  }, [index]);
  return <canvas ref={ref} aria-hidden="true" className="block rounded-lg bg-black" />;
}

/**
 * The island: a frosted glass bar at the bottom centre, a small working demo of Cay, my
 * Dynamic Island for Windows. Collapsed, it shows Lagos time of day and an
 * ambient dot-matrix scene, or a status from the page ("Viewing Apperio",
 * "Email copied"). Tap it (or press G) and it grows into a card with a
 * greeting and a couple of dot-matrix games.
 *
 * Escape or a click outside closes it. Focus moves into the card on open and
 * back to the pill on close.
 */
export default function Island() {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [ownStatus, setStatus] = useState<IslandStatus | null>(null);
  const [standing, setStanding] = useState<IslandStatus | null>(null);
  // Page statuses take the pill over; music only changes the ambient scene.
  const status = ownStatus;
  const music = standing?.icon === "music" ? standing : null;
  const [announcement, setAnnouncement] = useState("");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  const time = useLagosTime();
  const reduced = useReducedMotion();
  const narrow = useMediaQuery("(max-width: 639px)");

  const shellRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The shell takes the size of whatever is inside, and CSS animates between sizes.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const openIsland = useCallback(() => {
    setOpen(true);
    playSound("open");
  }, []);

  const closeIsland = useCallback(() => {
    setOpen(false);
    setPlaying(false);
    playSound("close");
    pillRef.current?.focus({ preventScroll: true });
  }, []);

  // Focus the play button when the card opens (or when a game is left).
  useEffect(() => {
    if (open && !playing) playRef.current?.focus({ preventScroll: true });
  }, [open, playing]);

  // Escape, click outside, and the G shortcut.
  useEffect(() => {
    const onToggle = () => (open ? closeIsland() : openIsland());
    window.addEventListener(ISLAND_TOGGLE_EVENT, onToggle);
    if (!open) return () => window.removeEventListener(ISLAND_TOGGLE_EVENT, onToggle);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeIsland();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!shellRef.current?.contains(e.target as Node)) closeIsland();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener(ISLAND_TOGGLE_EVENT, onToggle);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, openIsland, closeIsland]);

  // Statuses sent from the page. Music is a standing status underneath the rest.
  useEffect(() => {
    setStanding(getStandingStatus());
    const onStatus = (e: Event) => {
      const detail = (e as CustomEvent<IslandStatus>).detail;
      if (detail.id === STANDING_ID) {
        setStanding(detail);
        return;
      }
      setStatus(detail);
      if (detail.announce) setAnnouncement(detail.text);
      if (statusTimer.current) clearTimeout(statusTimer.current);
      if (detail.ttl) {
        statusTimer.current = setTimeout(
          () => setStatus((s) => (s?.id === detail.id ? null : s)),
          detail.ttl
        );
      }
    };
    const onClear = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id === STANDING_ID) setStanding(null);
      setStatus((s) => (s?.id === id ? null : s));
    };
    window.addEventListener(ISLAND_STATUS_EVENT, onStatus);
    window.addEventListener(ISLAND_CLEAR_EVENT, onClear);
    return () => {
      window.removeEventListener(ISLAND_STATUS_EVENT, onStatus);
      window.removeEventListener(ISLAND_CLEAR_EVENT, onClear);
      if (statusTimer.current) clearTimeout(statusTimer.current);
    };
  }, []);

  // Hover statuses: any element with data-island-status (project cards) shows
  // its text while the pointer is over it. Mouse and trackpad only.
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let current: Element | null = null;
    const onOver = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-island-status]") ?? null;
      if (el === current) return;
      current = el;
      if (el) {
        setStatus({ id: "hover", text: el.getAttribute("data-island-status") ?? "", icon: "eye" });
      } else {
        setStatus((s) => (s?.id === "hover" ? null : s));
      }
    };
    document.addEventListener("pointerover", onOver);
    return () => document.removeEventListener("pointerover", onOver);
  }, []);

  const hour = time?.hour ?? 12;
  const TimeIcon = timeIcon(hour);
  const game = GAMES[index];
  const Game = game.component;
  const StatusIcon = status?.icon ? STATUS_ICONS[status.icon] : null;
  const cycle = (dir: number) => {
    setIndex((i) => (i + dir + GAMES.length) % GAMES.length);
    playSound("tick");
  };

  return (
    <div
      className="fixed left-1/2 z-[70] -translate-x-1/2"
      style={{ bottom: "max(env(safe-area-inset-bottom), 1rem)" }}
    >
      <div
        ref={shellRef}
        className={cn(
          // Frosted glass: the page shows through, softly blurred. The tint is
          // dark enough to keep the text above AA on a white page.
          "relative overflow-hidden bg-neutral-950/65 text-neutral-100 ring-1 ring-white/15 backdrop-blur-[10px] backdrop-saturate-150",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_40px_-8px_rgba(0,0,0,0.35)]",
          "supports-[not(backdrop-filter:blur(1px))]:bg-neutral-950",
          !reduced && "transition-[width,height,border-radius] duration-300 ease-[cubic-bezier(0.32,1.2,0.6,1)]"
        )}
        style={{
          width: size?.w ?? 120,
          height: size?.h ?? 40,
          borderRadius: open ? 24 : 14,
        }}
      >
        <div ref={contentRef} className="absolute bottom-0 left-1/2 w-max -translate-x-1/2">
          <button
            ref={pillRef}
            type="button"
            onClick={() => (open ? closeIsland() : openIsland())}
            aria-expanded={open}
            aria-controls={open ? PANEL_ID : undefined}
            aria-label={open ? "Close the island" : "Open the island: greetings and mini games"}
            data-tooltip={open ? undefined : music ? `Femi is playing ${music.text}` : "Tap to play"}
            className={cn(
              "flex h-10 items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400",
              open ? "w-full rounded-t-[24px] pl-2 pr-3.5 pt-2" : "rounded-[14px] px-3.5"
            )}
          >
            {open && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-amber-400/15 text-amber-400">
                <TimeIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
            {open ? (
              <span className="flex flex-1 items-baseline justify-between gap-4 pr-1">
                <span className="text-sm font-medium">{greeting(hour)}</span>
                <span className="font-mono text-xs tabular-nums text-neutral-300">
                  {time ? `${time.label} in Lagos` : ""}
                </span>
              </span>
            ) : status ? (
              <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
                {status.icon === "music" ? (
                  <Waveform playing={!reduced} />
                ) : (
                  StatusIcon && <StatusIcon className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                )}
                <span className="max-w-[min(15rem,55vw)] truncate">{status.text}</span>
              </span>
            ) : (
              <Ambient cols={narrow ? 14 : 24} animate={!reduced} music={Boolean(music)} />
            )}
          </button>

          {open && (
            <div
              id={PANEL_ID}
              role="region"
              aria-label="Mini games"
              className={cn("px-3 pb-3 pt-2", !reduced && "animate-in fade-in duration-200 delay-75 fill-mode-both")}
            >
              {playing ? (
                <Game onExit={() => setPlaying(false)} />
              ) : (
                <div className="w-[min(300px,calc(100vw-3rem))]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cycle(-1)}
                      aria-label="Previous game"
                      className="rounded-full p-1.5 text-neutral-300 transition-[color,transform] hover:text-white active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="flex flex-1 flex-col items-center gap-2">
                      <Preview index={index} />
                      <div className="text-center" aria-live="polite">
                        <p className="text-sm font-medium">{game.name}</p>
                        <p className="text-xs text-neutral-300">{game.blurb}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => cycle(1)}
                      aria-label="Next game"
                      className="rounded-full p-1.5 text-neutral-300 transition-[color,transform] hover:text-white active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    ref={playRef}
                    type="button"
                    onClick={() => {
                      setPlaying(true);
                      playSound("open");
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-amber-400 py-2 text-sm font-medium text-neutral-950 transition-transform duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Play {game.name}
                  </button>
                  <Link
                    href="/projects/cay"
                    onClick={() => setOpen(false)}
                    className="mt-3 block text-center text-[11px] text-neutral-300 underline-offset-2 hover:text-white hover:underline"
                  >
                    A tiny version of Cay, my Dynamic Island for Windows
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
