"use client";

import { useEffect, useRef, useState } from "react";
import { COLORS, Matrix, readBest, writeBest } from "../matrix";
import { GameShell } from "./GameShell";
import { useFrameLoop } from "./useFrameLoop";
import { playSound } from "@/lib/sound";
import type { GameProps } from "./registry";

const ID = "blockbreaker";
const COLS = 64;
const ROWS = 34;
const CELL = 5;
const LIVES = 3;

// Bricks: 12 across, 4 dots wide with a 1 dot gap; 5 rows, 1 dot tall with a gap.
const BRICK_COLS = 12;
const BRICK_ROWS = 5;
const BRICK_W = 4;
const BRICK_STEP = 5;
const BRICK_LEFT = 2;
const BRICK_TOP = 3;
const ROW_COLORS = [COLORS.red, COLORS.accent, COLORS.green, COLORS.on, COLORS.mid];

const PADDLE_W = 9;
const PADDLE_Y = ROWS - 2;
const MAX_ANGLE = (60 * Math.PI) / 180;

type Phase = "ready" | "play" | "over";

const fullWall = () => Array.from({ length: BRICK_ROWS }, () => Array<boolean>(BRICK_COLS).fill(true));

/** Which brick (if any) covers a dot. */
function brickAt(x: number, y: number): [number, number] | null {
  const dy = y - BRICK_TOP;
  if (dy < 0 || dy % 2 !== 0) return null;
  const r = dy / 2;
  if (r >= BRICK_ROWS) return null;
  const dx = x - BRICK_LEFT;
  if (dx < 0 || dx % BRICK_STEP >= BRICK_W) return null;
  const c = Math.floor(dx / BRICK_STEP);
  if (c >= BRICK_COLS) return null;
  return [r, c];
}

/**
 * Block Breaker: keep the ball in play with the paddle and clear the wall.
 * Where the ball lands on the paddle sets its angle. Each cleared wall comes
 * back faster. Three misses and it's over.
 */
export default function BlockBreaker({ onExit }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matrix = useRef<Matrix | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [best, setBest] = useState(0);
  const [announce, setAnnounce] = useState("");

  // Mutable game state lives in a ref so the frame loop doesn't re-render React.
  const g = useRef({
    px: (COLS - PADDLE_W) / 2,
    targetX: null as number | null,
    left: false,
    right: false,
    x: COLS / 2,
    y: PADDLE_Y - 1,
    vx: 0,
    vy: 0,
    stuck: true,
    level: 1,
    speed: 26,
    score: 0,
    lives: LIVES,
    bricks: fullWall(),
    left_: BRICK_ROWS * BRICK_COLS,
    flash: 0,
    t: 0,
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
    Object.assign(g.current, {
      px: (COLS - PADDLE_W) / 2, stuck: true, level: 1, speed: 26, score: 0, lives: LIVES,
      bricks: fullWall(), left_: BRICK_ROWS * BRICK_COLS, flash: 0, t: 0, done: false,
    });
    setScore(0);
    setLives(LIVES);
    setAnnounce("");
    setPhase("play");
  };

  const launch = () => {
    const s = g.current;
    if (!s.stuck) return;
    s.stuck = false;
    const a = (Math.random() - 0.5) * 0.8;
    s.vx = Math.sin(a) * s.speed;
    s.vy = -Math.cos(a) * s.speed;
    playSound("tick");
  };

  const end = () => {
    const s = g.current;
    setPhase("over");
    if (s.score > readBest(ID)) {
      writeBest(ID, s.score);
      setBest(s.score);
      setAnnounce(`Game over. New best: ${s.score}.`);
    } else {
      setAnnounce(`Game over. You scored ${s.score}.`);
    }
  };

  const step = (dt: number) => {
    const s = g.current;
    s.t += dt;

    // Paddle: keys, or ease toward the pointer.
    if (s.targetX !== null) s.px += (s.targetX - s.px) * Math.min(1, dt * 16);
    if (s.left) s.px -= 40 * dt;
    if (s.right) s.px += 40 * dt;
    s.px = Math.max(0, Math.min(COLS - PADDLE_W, s.px));

    if (s.stuck) {
      s.x = s.px + PADDLE_W / 2;
      s.y = PADDLE_Y - 1;
    } else {
      // Small sub-steps so a fast ball can't skip through a brick.
      const steps = Math.ceil((s.speed * dt) / 0.5);
      const h = dt / steps;
      for (let i = 0; i < steps && !s.stuck; i++) {
        const prevX = Math.round(s.x);
        const prevY = Math.round(s.y);
        s.x += s.vx * h;
        s.y += s.vy * h;

        // Walls and ceiling.
        if (s.x < 0) { s.x = -s.x; s.vx = Math.abs(s.vx); playSound("tick"); }
        if (s.x > COLS - 1) { s.x = 2 * (COLS - 1) - s.x; s.vx = -Math.abs(s.vx); playSound("tick"); }
        if (s.y < 0) { s.y = -s.y; s.vy = Math.abs(s.vy); playSound("tick"); }

        // Bricks.
        const hit = brickAt(Math.round(s.x), Math.round(s.y));
        if (hit && s.bricks[hit[0]][hit[1]]) {
          s.bricks[hit[0]][hit[1]] = false;
          s.left_ -= 1;
          s.score += 10 * s.level;
          setScore(s.score);
          playSound("hit");
          // Came in from above or below: bounce vertically. Otherwise from the side.
          if (prevY !== Math.round(s.y)) s.vy = -s.vy;
          else if (prevX !== Math.round(s.x)) s.vx = -s.vx;
          else s.vy = -s.vy;
          if (s.left_ === 0) {
            s.level += 1;
            s.speed = 26 + (s.level - 1) * 4;
            s.bricks = fullWall();
            s.left_ = BRICK_ROWS * BRICK_COLS;
            s.stuck = true;
            playSound("score");
            setAnnounce(`Wall cleared. Level ${s.level}.`);
          }
        }

        // Paddle.
        if (s.vy > 0 && s.y >= PADDLE_Y - 0.5 && s.y < PADDLE_Y + 1 && s.x >= s.px - 0.5 && s.x <= s.px + PADDLE_W + 0.5) {
          const rel = Math.max(-1, Math.min(1, (s.x - (s.px + PADDLE_W / 2)) / (PADDLE_W / 2)));
          const a = rel * MAX_ANGLE;
          s.vx = Math.sin(a) * s.speed;
          s.vy = -Math.cos(a) * s.speed;
          s.y = PADDLE_Y - 0.5;
          playSound("tick");
        }

        // Missed.
        if (s.y > ROWS) {
          s.lives -= 1;
          s.flash = 0.3;
          s.stuck = true;
          setLives(s.lives);
          playSound("miss");
        }
      }
    }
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
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        if (!s.bricks[r][c]) continue;
        const x0 = BRICK_LEFT + c * BRICK_STEP;
        for (let i = 0; i < BRICK_W; i++) m.set(x0 + i, BRICK_TOP + r * 2, ROW_COLORS[r]);
      }
    }
    const paddleColor = s.flash > 0 ? COLORS.red : COLORS.accent;
    for (let i = 0; i < PADDLE_W; i++) m.set(Math.round(s.px) + i, PADDLE_Y, paddleColor);
    m.set(s.x, s.y, COLORS.on);
    m.render();
  };

  useFrameLoop(step, phase === "play");

  // Pointer: the paddle follows the pointer; a tap launches the ball.
  const colFromEvent = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * COLS - PADDLE_W / 2;
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (phase !== "play") return start();
    e.currentTarget.setPointerCapture(e.pointerId);
    g.current.targetX = colFromEvent(e);
    launch();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (phase === "play" && (e.pointerType === "mouse" || e.buttons)) g.current.targetX = colFromEvent(e);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const s = g.current;
    if (e.key === "ArrowLeft" || e.key === "a") { s.left = true; s.targetX = null; e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "d") { s.right = true; s.targetX = null; e.preventDefault(); }
    else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (phase !== "play") start();
      else launch();
    }
  };
  const onKeyUp = (e: React.KeyboardEvent) => {
    const s = g.current;
    if (e.key === "ArrowLeft" || e.key === "a") s.left = false;
    else if (e.key === "ArrowRight" || e.key === "d") s.right = false;
  };

  const instructions = "Arrow keys or drag to move the paddle. Space or tap to launch the ball.";

  return (
    <GameShell
      name="Block Breaker"
      instructions={instructions}
      score={score}
      best={best}
      extra={
        <span className="font-mono text-xs tracking-widest text-amber-400" aria-label={`${lives} balls left`}>
          {"●".repeat(Math.max(0, lives))}
          <span className="text-neutral-600">{"●".repeat(LIVES - Math.max(0, lives))}</span>
        </span>
      }
      message={
        phase === "ready" ? (
          <>
            <p className="font-medium">Break down the wall.</p>
            <p className="mt-1 text-xs text-neutral-300">Move with the arrows or drag. Space or tap launches.</p>
            <p className="mt-3 text-xs text-amber-300">Tap or press Space to start</p>
          </>
        ) : phase === "over" ? (
          <>
            <p className="font-medium">{score} points</p>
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
      />
    </GameShell>
  );
}
