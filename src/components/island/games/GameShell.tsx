"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { ArrowLeft } from "lucide-react";

interface GameShellProps {
  name: string;
  /** Plain-language controls, read by screen readers and shown on the start screen. */
  instructions: string;
  score: number;
  best: number;
  /** Extra HUD on the right (lives, shots). */
  extra?: React.ReactNode;
  /** Overlay message (start, paused, game over). Null while playing. */
  message: React.ReactNode | null;
  /** Live line for screen readers (goal, saved, game over). */
  announce?: string;
  onExit: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  onKeyUp?: (e: React.KeyboardEvent) => void;
  children: React.ReactNode;
}

/**
 * Frame shared by the island games: a back button, score and best, the canvas,
 * and an overlay for start and game-over screens. The play area takes keyboard
 * focus when the game opens; its keys are kept from the page-wide shortcuts.
 */
export const GameShell = forwardRef<HTMLDivElement, GameShellProps>(function GameShell(
  { name, instructions, score, best, extra, message, announce, onExit, onKeyDown, onKeyUp, children },
  ref
) {
  const areaRef = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => areaRef.current!);

  useEffect(() => {
    areaRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="w-[min(320px,calc(100vw-3rem))]">
      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
        <button
          type="button"
          onClick={onExit}
          className="-ml-1 inline-flex items-center gap-1 rounded-full px-1.5 py-1 text-neutral-400 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Games
        </button>
        <p className="font-mono tabular-nums text-neutral-300">
          <span className="sr-only">{name}. </span>
          {score}
          <span className="text-neutral-400"> / best </span>
          {best}
        </p>
        <div className="min-w-[3rem] text-right">{extra}</div>
      </div>
      <div
        ref={areaRef}
        tabIndex={0}
        role="group"
        aria-label={`${name}. ${instructions}`}
        data-capture-keys=""
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        className="relative touch-none select-none overflow-hidden rounded-xl bg-black outline-none ring-amber-400/70 focus-visible:ring-2"
      >
        {children}
        {message && (
          // pointer-events-none: taps go through to the canvas, which starts the game.
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60 p-4 text-center text-sm leading-snug text-neutral-100">
            <div>{message}</div>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
});
