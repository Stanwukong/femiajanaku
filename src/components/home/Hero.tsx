"use client";

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Container } from "@/components/ui/Container";
import { playSound } from "@/lib/sound";
import { NudgeText, RISE_STEP } from "@/components/home/hero/NudgeText";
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

/*
 * Page-load entrance (.blur-rise): everything rises from below as it comes
 * into focus, in reading order. The headline goes word by word; these are
 * the seconds each part starts at.
 */
const LEAD_AT = 0.12;
const LEAD_WORDS = LEAD.split(" ");
const TILE_AT = LEAD_AT + LEAD_WORDS.length * RISE_STEP;
const REST_AT = TILE_AT + RISE_STEP;
const HEADLINE_END = REST_AT + REST.split(" ").length * RISE_STEP;

/** The CSS variable .blur-rise reads its delay from. */
const at = (s: number) => ({ "--d": `${s.toFixed(2)}s` }) as React.CSSProperties;

export function Hero() {
  const [askOpen, setAskOpen] = useState(false);
  const tileRef = useRef<HTMLButtonElement>(null);

  const closeAsk = useCallback(() => {
    setAskOpen(false);
    playSound("close");
    tileRef.current?.focus();
  }, []);

  return (
    <section className="relative pb-8 pt-20 md:pb-12 md:pt-28" data-animate="entrance">
      <Container size="lg">
        <div className="max-w-[46rem]">
          {/* Intro line and availability */}
          <div className="blur-rise mb-5 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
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
            <p className="font-display text-[clamp(2rem,4.6vw,3.4rem)] font-medium leading-[1.14] tracking-tight">
              <span aria-hidden="true">
                {LEAD_WORDS.map((word, i) => (
                  <span key={i}>
                    <span className="blur-rise inline-block" style={at(LEAD_AT + i * RISE_STEP)}>
                      {word}
                    </span>{" "}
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
                style={at(TILE_AT)}
                className="blur-rise relative mr-[0.15em] inline-block h-[0.74em] w-[1.25em] rounded-[0.16em] bg-neutral-900 align-[-0.02em] text-amber-400 shadow-[0_0.08em_0.2em_rgba(0,0,0,0.25)] transition-transform duration-150 active:scale-[0.94] focus-ring dark:bg-neutral-800 dark:ring-1 dark:ring-white/10"
              >
                <span className="absolute inset-0 flex items-center justify-center font-mono text-[0.34em] leading-none">
                  &gt;<span className="caret-blink">_</span>
                </span>
                <AskHint hidden={askOpen} />
              </button>
              <NudgeText text={REST} className="text-muted-foreground" riseAt={REST_AT} />
              <span aria-hidden="true" className="blur-rise inline-block" style={at(HEADLINE_END)}>
                .
              </span>
            </p>
            {askOpen && <AskPanel id={PANEL_ID} onClose={closeAsk} anchorRef={tileRef} />}
          </div>

          {/* Intro. TODO(femi): review. */}
          <p
            className="blur-rise mt-7 max-w-[34rem] text-[15px] leading-relaxed text-muted-foreground md:text-base"
            style={at(HEADLINE_END + 0.1)}
          >
            I take on contract work from Lagos, for teams anywhere: agents and
            RAG pipelines, product builds from zero, and frontends that need to
            feel fast. Right now I&apos;m an engineer at Bles and I run Apperio,
            so I know what shipping on a deadline looks like.
          </p>

          <div className="blur-rise" style={at(HEADLINE_END + 0.2)}>
            <LagosLine className="mt-3 text-sm text-muted-foreground" />
          </div>

          <div className="blur-rise" style={at(HEADLINE_END + 0.3)}>
            <WorkedWith className="mt-10" />
          </div>
        </div>
      </Container>
    </section>
  );
}
