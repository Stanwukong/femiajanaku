"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/*
 * TODO(femi): placeholder signature. Export your real signature as a single
 * stroked SVG path (no fill) and paste its d attribute and viewBox here.
 */
const VIEWBOX = "0 0 200 70";
const PATHS = [
  // F
  "M 34 14 C 26 30 22 44 18 58 M 22 16 C 34 12 46 11 56 12 M 24 36 C 31 34 38 33 44 33",
  // emi, joined
  "M 48 46 C 54 44 58 40 56 37 C 53 34 46 40 46 46 C 46 52 54 52 60 47 C 64 43 66 40 67 38 C 66 44 65 48 66 51 C 68 44 72 38 76 39 C 78 41 76 47 76 51 C 79 44 83 38 87 39 C 89 41 87 47 88 51 C 90 50 94 46 96 42 C 95 46 95 49 97 51 M 99 32 L 99.5 33",
  // underline flourish
  "M 14 62 C 60 58 120 57 186 54",
];

/**
 * A handwritten signature that draws itself once, when it scrolls into view.
 * Under reduced motion it is simply there.
 */
export function Signature({ className }: { className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const paths = Array.from(svg.querySelectorAll("path"));

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDrawn(true);
      return;
    }

    // Hide each stroke behind a dash as long as itself.
    paths.forEach((p) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        let delay = 0;
        paths.forEach((p) => {
          const len = p.getTotalLength();
          const duration = Math.max(250, len * 4.5);
          p.style.transition = `stroke-dashoffset ${duration}ms cubic-bezier(0.55, 0, 0.35, 1) ${delay}ms`;
          p.style.strokeDashoffset = "0";
          delay += duration * 0.85;
        });
        setDrawn(true);
      },
      { threshold: 0.6 }
    );
    io.observe(svg);
    return () => io.disconnect();
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox={VIEWBOX}
      role="img"
      aria-label="Femi's signature"
      data-drawn={drawn || undefined}
      className={cn("h-14 w-auto text-foreground", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
