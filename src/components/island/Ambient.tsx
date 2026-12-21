"use client";

import { useEffect, useRef } from "react";
import { Matrix } from "./matrix";
import { useFrameLoop } from "./games/useFrameLoop";

const ROWS = 5;
const CELL = 4;
const FPS = 8;

/**
 * The collapsed island's ambient scene: a dot-matrix skyline drifting past,
 * with lit windows and a few stars twinkling. While I'm playing music on
 * Spotify the same dots become an equaliser instead. It runs at 8 frames a
 * second (12 for the equaliser), stops when the tab is hidden, and is a single
 * still frame under reduced motion.
 */
export function Ambient({
  cols,
  animate,
  music = false,
}: {
  cols: number;
  animate: boolean;
  music?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const m = useRef<Matrix | null>(null);
  const state = useRef({ acc: 0, offset: 0, heights: [] as number[], tick: 0 });

  useEffect(() => {
    if (!canvasRef.current) return;
    m.current = new Matrix(canvasRef.current, cols, ROWS, CELL);
    // A long skyline that loops.
    state.current.heights = Array.from({ length: 64 }, (_, i) =>
      i % 7 === 6 ? 0 : 1 + Math.floor(Math.abs(Math.sin(i * 1.7) * 3.4))
    );
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, music]);

  const draw = () => {
    const mx = m.current;
    if (!mx) return;
    const s = state.current;
    mx.clear();
    if (music) {
      // Each column is a band: two slow waves out of step, so neighbours move
      // together like a real spectrum rather than at random. Bass on the left
      // runs a little taller. The top dot of each bar is amber.
      for (let x = 0; x < cols; x++) {
        const t = s.tick / 12;
        const v =
          0.5 +
          0.3 * Math.sin(t * 2.3 + x * 0.55) +
          0.2 * Math.sin(t * 5.1 + x * 1.9 + Math.sin(t + x));
        const bass = 1 - (x / cols) * 0.35;
        const h = Math.max(1, Math.min(ROWS, Math.round(v * bass * ROWS + 0.4)));
        for (let k = 0; k < h; k++) {
          const y = ROWS - 1 - k;
          mx.set(x, y, k === h - 1 ? "rgba(245,158,11,0.9)" : "rgba(255,255,255,0.55)");
        }
      }
      mx.render();
      return;
    }
    for (let x = 0; x < cols; x++) {
      const h = s.heights[(x + s.offset) % s.heights.length];
      for (let k = 0; k < h; k++) {
        const y = ROWS - 1 - k;
        // A few windows glow amber, flickering slowly.
        const lit = ((x + s.offset) * 7 + k * 13 + Math.floor(s.tick / 6)) % 11 === 0;
        mx.set(x, y, lit ? "rgba(245,158,11,0.85)" : "rgba(255,255,255,0.32)");
      }
    }
    // Stars in the top row.
    for (let x = 0; x < cols; x++) {
      if ((x * 31 + s.tick * 3) % 47 === 0) mx.set(x, 0, "rgba(255,255,255,0.7)");
    }
    mx.render();
  };

  useFrameLoop((dt) => {
    const s = state.current;
    s.acc += dt;
    if (s.acc < 1 / (music ? 12 : FPS)) return;
    s.acc = 0;
    s.tick += 1;
    if (s.tick % 4 === 0) s.offset = (s.offset + 1) % s.heights.length;
    draw();
  }, animate);

  return <canvas ref={canvasRef} aria-hidden="true" className="block" />;
}
