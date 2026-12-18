"use client";

import { useEffect, useRef, useState } from "react";
import { COLORS, Matrix, readBest, writeBest } from "../matrix";
import { GameShell } from "./GameShell";
import { useFrameLoop } from "./useFrameLoop";
import { playSound } from "@/lib/sound";
import type { GameProps } from "./registry";

const ID = "bughunt";
const COLS = 64;
const ROWS = 34;
const CELL = 5;
const PLAYER_Y = ROWS - 2;
const LIVES = 3;

const SHIP = [".#.", "###"];
const BUG_FRAMES = [
  ["#.#", ".#.", "#.#"],
  [".#.", "###", ".#."],
];

interface Bug { x: number; y: number; speed: number; phase: number }
interface Shot { x: number; y: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number }

type Phase = "ready" | "play" | "over";

/**
 * Bug Hunt: bugs drift down the screen; move along the bottom and hold to fire.
 * Each squashed bug speeds the next ones up. Three bugs through and it's over.
 */
export default function BugHunt({ onExit }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matrix = useRef<Matrix | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [best, setBest] = useState(0);
  const [announce, setAnnounce] = useState("");

  // Mutable game state lives in a ref so the frame loop doesn't re-render React.
  const g = useRef({
    x: COLS / 2 - 1,
    targetX: null as number | null,
    left: false,
    right: false,
    firing: false,
    cooldown: 0,
    spawn: 0.6,
    t: 0,
    score: 0,
    lives: LIVES,
    bugs: [] as Bug[],
    shots: [] as Shot[],
    sparks: [] as Spark[],
    flash: 0,
    done: false,
  });

  useEffect(() => {
    if (!canvasRef.current) return;
    matrix.current = new Matrix(canvasRef.current, COLS, ROWS, CELL);
    setBest(readBest(ID));
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    const s = g.current;
    Object.assign(s, {
      x: COLS / 2 - 1, cooldown: 0, spawn: 0.6, t: 0, score: 0, lives: LIVES,
      bugs: [], shots: [], sparks: [], flash: 0, firing: false, done: false,
    });
    setScore(0);
    setLives(LIVES);
    setAnnounce("");
    setPhase("play");
  };

  const end = () => {
    const s = g.current;
    setPhase("over");
    playSound("miss");
    if (s.score > readBest(ID)) {
      writeBest(ID, s.score);
      setBest(s.score);
      setAnnounce(`Game over. New best: ${s.score}.`);
    } else {
      setAnnounce(`Game over. You squashed ${s.score}.`);
    }
  };

  const burst = (x: number, y: number) => {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      g.current.sparks.push({ x, y, vx: Math.cos(a) * 14, vy: Math.sin(a) * 14, life: 0.35 });
    }
  };

  const step = (dt: number) => {
    const s = g.current;
    s.t += dt;
    const pace = Math.min(3, 1 + s.score * 0.045);

    // Move: keys, or ease toward the pointer.
    if (s.targetX !== null) s.x += (s.targetX - s.x) * Math.min(1, dt * 14);
    if (s.left) s.x -= 34 * dt;
    if (s.right) s.x += 34 * dt;
    s.x = Math.max(0, Math.min(COLS - 3, s.x));

    // Fire while held.
    s.cooldown -= dt;
    if (s.firing && s.cooldown <= 0) {
      s.shots.push({ x: Math.round(s.x) + 1, y: PLAYER_Y - 1 });
      s.cooldown = 0.16;
      playSound("tick");
    }
    s.shots.forEach((b) => (b.y -= 46 * dt));
    s.shots = s.shots.filter((b) => b.y > -1);

    // Spawn bugs faster as the score climbs.
    s.spawn -= dt;
    if (s.spawn <= 0) {
      s.bugs.push({ x: 1 + Math.random() * (COLS - 5), y: -3, speed: 3 + Math.random() * 2.5, phase: Math.random() * 6 });
      s.spawn = Math.max(0.32, 1.15 - s.score * 0.03) * (0.7 + Math.random() * 0.6);
    }
    for (const bug of s.bugs) {
      bug.y += bug.speed * pace * dt;
      bug.x += Math.sin(s.t * 2.2 + bug.phase) * 6 * dt;
      bug.x = Math.max(0, Math.min(COLS - 3, bug.x));
    }

    // Hits.
    for (const bug of s.bugs) {
      for (const shot of s.shots) {
        if (shot.x >= bug.x - 0.5 && shot.x <= bug.x + 2.5 && shot.y >= bug.y - 0.5 && shot.y <= bug.y + 2.5) {
          burst(bug.x + 1, bug.y + 1);
          bug.y = 999;
          shot.y = -10;
          s.score += 1;
          setScore(s.score);
          playSound("hit");
        }
      }
    }
    // Bugs that got through.
    for (const bug of s.bugs) {
      if (bug.y > PLAYER_Y - 1 && bug.y < 999) {
        bug.y = 999;
        s.lives -= 1;
        s.flash = 0.25;
        setLives(s.lives);
        playSound("miss");
      }
    }
    s.bugs = s.bugs.filter((b) => b.y < 999);
    s.shots = s.shots.filter((b) => b.y > -1);
    s.sparks.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    });
    s.sparks = s.sparks.filter((p) => p.life > 0);
    s.flash = Math.max(0, s.flash - dt);

    draw();
    // Guarded: the loop can run once more before React stops it.
    if (s.lives <= 0 && !s.done) {
      s.done = true;
      end();
    }
  };

  const draw = () => {
    const m = matrix.current;
    if (!m) return;
    const s = g.current;
    m.clear();
    const frame = BUG_FRAMES[Math.floor(s.t * 3) % 2];
    for (const bug of s.bugs) m.sprite(bug.x, bug.y, frame, s.flash > 0 ? COLORS.red : COLORS.on);
    for (const b of s.shots) m.set(b.x, b.y, COLORS.accent);
    for (const p of s.sparks) m.set(p.x, p.y, COLORS.accentDim);
    m.sprite(s.x, PLAYER_Y, SHIP, COLORS.accent);
    m.render();
  };

  useFrameLoop(step, phase === "play");

  // Pointer: move to the pointer's column; hold anywhere to fire.
  const colFromEvent = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * COLS - 1.5;
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (phase !== "play") return start();
    e.currentTarget.setPointerCapture(e.pointerId);
    g.current.targetX = colFromEvent(e);
    g.current.firing = true;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (phase === "play" && (e.pointerType === "mouse" || e.buttons)) g.current.targetX = colFromEvent(e);
  };
  const onPointerUp = () => {
    g.current.firing = false;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const s = g.current;
    if (e.key === "ArrowLeft" || e.key === "a") { s.left = true; s.targetX = null; e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "d") { s.right = true; s.targetX = null; e.preventDefault(); }
    else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (phase !== "play") start();
      else s.firing = true;
    }
  };
  const onKeyUp = (e: React.KeyboardEvent) => {
    const s = g.current;
    if (e.key === "ArrowLeft" || e.key === "a") s.left = false;
    else if (e.key === "ArrowRight" || e.key === "d") s.right = false;
    else if (e.key === " " || e.key === "Enter") s.firing = false;
  };

  const instructions = "Arrow keys or drag to move. Hold Space, or hold the screen, to fire.";

  return (
    <GameShell
      name="Bug Hunt"
      instructions={instructions}
      score={score}
      best={best}
      extra={
        <span className="font-mono text-xs tracking-widest text-amber-400" aria-label={`${lives} lives`}>
          {"●".repeat(Math.max(0, lives))}
          <span className="text-neutral-600">{"●".repeat(LIVES - Math.max(0, lives))}</span>
        </span>
      }
      message={
        phase === "ready" ? (
          <>
            <p className="font-medium">Bugs are shipping to prod.</p>
            <p className="mt-1 text-xs text-neutral-300">Move with the arrows or drag. Hold to fire.</p>
            <p className="mt-3 text-xs text-amber-300">Tap or press Space to start</p>
          </>
        ) : phase === "over" ? (
          <>
            <p className="font-medium">{score} bug{score === 1 ? "" : "s"} squashed</p>
            <p className="mt-3 text-xs text-amber-300">Tap or press Space to go again</p>
          </>
        ) : null
      }
      announce={announce}
      onExit={onExit}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    >
      <canvas
        ref={canvasRef}
        className="block"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
    </GameShell>
  );
}
