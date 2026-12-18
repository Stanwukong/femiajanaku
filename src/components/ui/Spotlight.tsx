"use client";

import { useEffect, useRef, useState } from "react";

const SIZE = 720;

/**
 * A very soft glow that follows the pointer across the page. It's one fixed
 * circle moved with transform (no repainting the page), sits behind all
 * content, and is tuned separately for light and dark. Mouse and trackpad only;
 * off under reduced motion.
 */
export function Spotlight() {
  const ref = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(fine.matches && !reduced.matches);
    update();
    fine.addEventListener("change", update);
    reduced.addEventListener("change", update);
    return () => {
      fine.removeEventListener("change", update);
      reduced.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const onMove = (e: PointerEvent) => {
      x = e.clientX - SIZE / 2;
      y = e.clientY - SIZE / 2;
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          el.style.opacity = "1";
        });
      }
    };
    const onLeave = () => {
      el.style.opacity = "0";
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="spotlight pointer-events-none fixed left-0 top-0 -z-[1] rounded-full opacity-0 transition-opacity duration-500"
      style={{ width: SIZE, height: SIZE }}
    />
  );
}
