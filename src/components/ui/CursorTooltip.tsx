"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A small pill label that trails the pointer. Any element with a
 * `data-tooltip` attribute gets one: company marks, socials, project cards, the
 * island. Mouse and trackpad only; touch keeps normal tap behaviour. It is
 * decorative (aria-hidden): every element it labels already has an accessible
 * name. Moves with transforms only, and doesn't trail under reduced motion.
 */
export function CursorTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setEnabled(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let frame = 0;
    let current: Element | null = null;

    const render = () => {
      // Ease toward the pointer for a slight lag; snap under reduced motion.
      x += (tx - x) * (reduced ? 1 : 0.22);
      y += (ty - y) * (reduced ? 1 : 0.22);
      el.style.transform = `translate3d(${x + 14}px, ${y + 18}px, 0)`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(render) : 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    let shown: string | null = null;
    const show = (label: string | null) => {
      if (label === shown) return;
      shown = label;
      setText(label);
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!current) {
        x = tx;
        y = ty;
      } else {
        // Labels can change while hovered (sound on and off, theme).
        show(current.getAttribute("data-tooltip") || null);
      }
      kick();
    };
    const onOver = (e: PointerEvent) => {
      const target = (e.target as Element | null)?.closest?.("[data-tooltip]") ?? null;
      if (target === current) return;
      current = target;
      show(target?.getAttribute("data-tooltip") || null);
      if (target) {
        x = e.clientX;
        y = e.clientY;
      }
    };
    const onLeaveWindow = () => {
      current = null;
      show(null);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerleave", onLeaveWindow);
    document.addEventListener("pointerdown", onLeaveWindow);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerleave", onLeaveWindow);
      document.removeEventListener("pointerdown", onLeaveWindow);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[9995] will-change-transform"
    >
      <span
        className={[
          "block whitespace-nowrap rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-md",
          "origin-top-left transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
          text ? "scale-100 opacity-100" : "scale-90 opacity-0",
        ].join(" ")}
      >
        {text}
      </span>
    </div>
  );
}
