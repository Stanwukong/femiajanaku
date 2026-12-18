"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * A small card sitting in the headline. Click (or Enter / Space) flips it to
 * show the Apperio mark; drag sideways to spin it and it settles on the nearest
 * face with a spring. Under reduced motion it swaps faces with no movement.
 */
export function ApperioCard() {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const card = cardRef.current;
    if (!button || !card) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let angle = 0;
    let drag: { x: number; start: number; moved: boolean } | null = null;

    const settle = (target: number) => {
      angle = target;
      gsap.to(card, {
        rotateY: target,
        duration: reduced ? 0 : 0.8,
        ease: "elastic.out(1, 0.55)",
        overwrite: true,
      });
    };
    const nearestFace = (a: number) => Math.round(a / 180) * 180;

    const onDown = (e: PointerEvent) => {
      if (reduced || e.button !== 0) return;
      drag = { x: e.clientX, start: angle, moved: false };
      button.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (!drag.moved) return;
      angle = drag.start + dx * 1.6;
      gsap.set(card, { rotateY: angle });
    };
    const onUp = () => {
      if (!drag) return;
      const wasDrag = drag.moved;
      drag = null;
      if (wasDrag) {
        settle(nearestFace(angle));
        // Swallow the click that follows a drag so it doesn't flip again.
        button.addEventListener("click", (ev) => ev.stopImmediatePropagation(), {
          capture: true,
          once: true,
        });
      }
    };
    const onClick = () => settle(nearestFace(angle) + 180);

    button.addEventListener("pointerdown", onDown);
    button.addEventListener("pointermove", onMove);
    button.addEventListener("pointerup", onUp);
    button.addEventListener("pointercancel", onUp);
    button.addEventListener("click", onClick);
    return () => {
      button.removeEventListener("pointerdown", onDown);
      button.removeEventListener("pointermove", onMove);
      button.removeEventListener("pointerup", onUp);
      button.removeEventListener("pointercancel", onUp);
      button.removeEventListener("click", onClick);
      gsap.killTweensOf(card);
    };
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="Flip the Apperio card"
      data-no-press=""
      data-tooltip="Apperio, my error tracker"
      className="relative ml-[0.12em] mr-[0.04em] inline-block h-[0.74em] w-[0.74em] touch-none select-none align-[-0.02em] [perspective:400px] focus-ring rounded-[0.16em]"
    >
      <span
        ref={cardRef}
        className="absolute inset-0 block [transform-style:preserve-3d]"
      >
        {/* Front: the "A." mark */}
        {/* Faces are drawn with CSS content, so the button's name is just its aria-label. */}
        <span className="absolute inset-0 flex items-center justify-center rounded-[0.16em] bg-neutral-900 text-[0.42em] font-bold text-white shadow-[0_0.08em_0.2em_rgba(0,0,0,0.25)] [backface-visibility:hidden] before:content-['A'] after:text-amber-400 after:content-['.'] dark:bg-neutral-100 dark:text-neutral-900 dark:after:text-amber-600" />
        {/* Back: Apperio */}
        <span className="absolute inset-0 flex items-center justify-center rounded-[0.16em] bg-amber-400 text-[0.2em] font-semibold tracking-tight text-neutral-950 [backface-visibility:hidden] [transform:rotateY(180deg)] before:content-['apperio']" />
      </span>
    </button>
  );
}
