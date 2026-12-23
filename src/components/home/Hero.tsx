"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Container } from "@/components/ui/Container";
import { playSound } from "@/lib/sound";
import { NudgeText } from "@/components/home/hero/NudgeText";
import { AskHint } from "@/components/home/hero/AskHint";
import { LagosLine } from "@/components/home/hero/LagosLine";
import { WorkedWith } from "@/components/home/hero/WorkedWith";

// Loaded only when someone opens the command bar.
const AskPanel = dynamic(() => import("@/components/home/hero/AskPanel"), {
  ssr: false,
});

// TODO(femi): confirm the headline wording.
const LEAD = "Fullstack & AI engineer,";
const REST = "shipping AI products and the web apps around them";
const FULL = "Fullstack and AI engineer, shipping AI products and the web apps around them.";

const PANEL_ID = "ask-panel";

// TODO(femi): review the intro.
const INTRO =
  "I take on contract work from Lagos, for teams anywhere: agents and RAG pipelines, product builds from zero, and frontends that need to feel fast. Right now I'm an engineer at Bles and I run Apperio, so I know what shipping on a deadline looks like.";

/*
 * Page-load entrance (.blur-rise): the hero rises into focus line by line,
 * top to bottom. Where the headline and intro wrap depends on the screen, so
 * this script runs right after the hero is parsed, before first paint: it
 * walks every [data-rise] in order, and gives each block, or each wrapped
 * line of a data-rise="lines" block (its [data-rise-w] words), the next
 * delay. Without JavaScript everything still rises, just all at once. On a
 * client-side visit the script doesn't run, so a layout effect does the same.
 */
function sequence(root: HTMLElement | null) {
  if (!root || root.hasAttribute("data-sequenced")) return;
  root.setAttribute("data-sequenced", "");
  const STEP = 0.13;
  let t = 0;
  const set = (el: HTMLElement) => el.style.setProperty("--d", `${t.toFixed(2)}s`);
  root.querySelectorAll<HTMLElement>("[data-rise]").forEach((el) => {
    if (el.getAttribute("data-rise") !== "lines") {
      set(el);
      t += STEP;
      return;
    }
    let top: number | null = null;
    el.querySelectorAll<HTMLElement>("[data-rise-w]").forEach((w) => {
      const r = w.getBoundingClientRect();
      if (top === null) top = r.top;
      else if (r.top > top + r.height * 0.5) {
        top = r.top;
        t += STEP;
      }
      set(w);
    });
    t += STEP;
  });
}
const SEQUENCE = `(${sequence.toString()})(document.currentScript && document.currentScript.parentElement);`;

/** One word of a line-by-line block. */
function Word({ children }: { children: React.ReactNode }) {
  return (
    <span data-rise-w="" className="blur-rise inline-block" suppressHydrationWarning>
      {children}
    </span>
  );
}

export function Hero() {
  const [askOpen, setAskOpen] = useState(false);
  const tileRef = useRef<HTMLButtonElement>(null);
  const riseRef = useRef<HTMLDivElement>(null);

  // Client-side visits: the inline script doesn't run, so sequence here.
  useLayoutEffect(() => sequence(riseRef.current), []);

  const closeAsk = useCallback(() => {
    setAskOpen(false);
    playSound("close");
    tileRef.current?.focus();
  }, []);

  return (
    <section className="relative pb-8 pt-20 md:pb-12 md:pt-28" data-animate="entrance">
      <Container size="lg">
        <div ref={riseRef} suppressHydrationWarning className="max-w-[46rem]">
          {/* Intro line and availability */}
          <div data-rise="" suppressHydrationWarning className="blur-rise mb-5 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span>I&apos;m Femi Ajanaku</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-xs text-foreground">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              Available for contract work
            </span>
          </div>

          {/* Headline. Screen readers get the plain sentence; the visual copy is decorative. */}
          <div className="relative">
            <h1 className="sr-only">{FULL}</h1>
            <p data-rise="lines" className="font-display text-[clamp(2rem,4.6vw,3.4rem)] font-medium leading-[1.14] tracking-tight">
              <span aria-hidden="true">
                {LEAD.split(" ").map((word, i) => (
                  <span key={i}>
                    <Word>{word}</Word>{" "}
                  </span>
                ))}
              </span>
              <button
                ref={tileRef}
                type="button"
                onClick={() => {
                  playSound(askOpen ? "close" : "open");
                  setAskOpen((v) => !v);
                }}
                aria-label="Ask about Femi"
                aria-expanded={askOpen}
                aria-controls={askOpen ? PANEL_ID : undefined}
                data-tooltip="Ask me anything"
                data-no-press=""
                // Content is absolutely placed so the tile has no text baseline of
                // its own: its bottom edge then sits on the sentence's baseline.
                data-rise-w=""
                suppressHydrationWarning
                className="blur-rise relative mr-[0.15em] inline-block h-[0.74em] w-[1.25em] rounded-[0.16em] bg-neutral-900 align-[-0.02em] text-amber-400 shadow-[0_0.08em_0.2em_rgba(0,0,0,0.25)] transition-transform [transition-duration:150ms] active:scale-[0.94] focus-ring dark:bg-neutral-800 dark:ring-1 dark:ring-white/10"
              >
                <span className="absolute inset-0 flex items-center justify-center font-mono text-[0.34em] leading-none">
                  &gt;<span className="caret-blink">_</span>
                </span>
                <AskHint hidden={askOpen} />
              </button>
              <NudgeText text={REST} className="text-muted-foreground" rise />
              <span aria-hidden="true">
                <Word>.</Word>
              </span>
            </p>
            {askOpen && <AskPanel id={PANEL_ID} onClose={closeAsk} anchorRef={tileRef} />}
          </div>

          {/* Intro. TODO(femi): review. */}
          <p data-rise="lines" className="mt-7 max-w-[34rem] text-[15px] leading-relaxed text-muted-foreground md:text-base">
            {INTRO.split(" ").map((word, i) => (
              <span key={i}>
                <Word>{word}</Word>{" "}
              </span>
            ))}
          </p>

          <div data-rise="" suppressHydrationWarning className="blur-rise">
            <LagosLine className="mt-3 text-sm text-muted-foreground" />
          </div>

          <div data-rise="" suppressHydrationWarning className="blur-rise">
            <WorkedWith className="mt-10" />
          </div>
          {/* Sequences the entrance by line; see SEQUENCE. */}
          <script dangerouslySetInnerHTML={{ __html: SEQUENCE }} />
        </div>
      </Container>
    </section>
  );
}
