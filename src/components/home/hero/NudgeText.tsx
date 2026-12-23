"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { cn } from "@/lib/utils";

interface NudgeTextProps {
  text: string;
  className?: string;
  /**
   * Seconds at which the first word starts its page-load entrance (see
   * .blur-rise); later words follow a beat apart. Leave out for no entrance.
   */
  riseAt?: number;
}

/** Seconds between one word's entrance and the next. */
export const RISE_STEP = 0.06;

/**
 * Text that steps out of the cursor's way. Each letter measures its distance
 * from the pointer, slides a few pixels directly away from it, and springs back
 * once the pointer moves on. On touch screens a sideways drag does the same,
 * while vertical swipes still scroll the page.
 *
 * The letters are decorative (aria-hidden): the parent renders the sentence
 * once more as plain text for screen readers. Letters are server-rendered, so
 * the headline paints at once; the effect attaches after hydration and is
 * skipped entirely under reduced motion.
 */
export function NudgeText({ text, className, riseAt }: NudgeTextProps) {
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const letters = Array.from(root.querySelectorAll<HTMLElement>("[data-l]"));
    const springBack = { duration: 0.7, ease: "elastic.out(1, 0.4)" };
    const xTo = letters.map((el) => gsap.quickTo(el, "x", springBack));
    const yTo = letters.map((el) => gsap.quickTo(el, "y", springBack));
    const moved = new Array<boolean>(letters.length).fill(false);

    // Letter centres in page coordinates, with any current offset removed so
    // measuring mid-spring is still accurate. Re-measured on resize, since
    // line wraps move letters around.
    let centres: { x: number; y: number }[] = [];
    let radius = 60;
    let push = 8;
    const measure = () => {
      centres = letters.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left + r.width / 2 + window.scrollX - Number(gsap.getProperty(el, "x")),
          y: r.top + r.height / 2 + window.scrollY - Number(gsap.getProperty(el, "y")),
        };
      });
      const size = parseFloat(getComputedStyle(root).fontSize) || 40;
      radius = size * 1.5;
      push = Math.min(10, size * 0.2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    // Fonts swapping in after first paint shift every letter.
    document.fonts?.ready.then(measure).catch(() => {});

    let frame = 0;
    let pointer: { x: number; y: number } | null = null;

    const apply = () => {
      frame = 0;
      for (let i = 0; i < letters.length; i++) {
        let tx = 0;
        let ty = 0;
        if (pointer) {
          const dx = centres[i].x - pointer.x;
          const dy = centres[i].y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < radius && dist > 0.5) {
            const strength = (1 - dist / radius) ** 2 * push;
            tx = (dx / dist) * strength;
            ty = (dy / dist) * strength * 0.6;
          }
        }
        if (tx !== 0 || ty !== 0) {
          moved[i] = true;
          xTo[i](tx);
          yTo[i](ty);
        } else if (moved[i]) {
          moved[i] = false;
          xTo[i](0);
          yTo[i](0);
        }
      }
    };

    const queue = (p: { x: number; y: number } | null) => {
      pointer = p;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    // Touch screens only send pointermove while a finger is down, so this
    // covers both hovering with a mouse and dragging a finger across.
    const onMove = (e: PointerEvent) => queue({ x: e.pageX, y: e.pageY });
    const onLeave = () => queue(null);

    // Anything above the headline can change height, so measure again on entry.
    root.addEventListener("pointerenter", measure);
    root.addEventListener("pointerdown", measure);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerup", onLeave);
    root.addEventListener("pointercancel", onLeave);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      root.removeEventListener("pointerenter", measure);
      root.removeEventListener("pointerdown", measure);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerup", onLeave);
      root.removeEventListener("pointercancel", onLeave);
      gsap.killTweensOf(letters);
    };
  }, [text]);

  const words = text.split(" ");

  return (
    <span
      ref={rootRef}
      aria-hidden="true"
      // pan-y: vertical swipes scroll the page, sideways drags reach the letters.
      className={cn("relative touch-pan-y", className)}
    >
      {words.map((word, w) => (
        <span key={w}>
          {/* Each word stays on one line; the spaces between words wrap as normal. */}
          {/* The entrance moves the word, the nudge moves its letters, so they never fight. */}
          <span
            className={cn("inline-block whitespace-nowrap", riseAt !== undefined && "blur-rise")}
            style={riseAt !== undefined ? ({ "--d": `${(riseAt + w * RISE_STEP).toFixed(2)}s` } as React.CSSProperties) : undefined}
          >
            {Array.from(word).map((char, c) => (
              <span key={c} data-l className="inline-block">
                {char}
              </span>
            ))}
          </span>
          {w < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}
