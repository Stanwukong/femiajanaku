"use client";

import { useEffect, useRef, useState } from "react";
import { COLORS, Matrix, readBest, writeBest } from "../matrix";
import { GameShell } from "./GameShell";
import { useFrameLoop } from "./useFrameLoop";
import { playSound } from "@/lib/sound";
import type { GameProps } from "./registry";

const ID = "penalty";
const COLS = 64;
const ROWS = 34;
const CELL = 5;
const SHOTS = 5;

// Goal frame
const POST_L = 12;
const POST_R = 51;
const BAR_Y = 5;
const LINE_Y = 19;
const BALL_START = { x: 31.5, y: 30 };

const KEEPER = [".#.", "###", "#.#"];
const KEEPER_REACH = 3; // columns either side of the keeper's centre

type Phase = "ready" | "aim" | "power" | "flight" | "result" | "over";
type Outcome = "goal" | "saved" | "over the bar" | "wide";

/**
 * Penalty: a keeper patrols the goal. Tap once to lock your aim as the marker
 * sweeps across, tap again to lock power, and the ball goes. Too much power and
 * it sails over. Five shots a round; the keeper gets quicker every shot.
 */
export default function Penalty({ onExit }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matrix = useRef<Matrix | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [results, setResults] = useState<boolean[]>([]);
  const [best, setBest] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [announce, setAnnounce] = useState("");

  const s = useRef({
    t: 0,
    keeperX: 31.5,
    keeperPhase: 0,
    keeperSpeed: 1.6,
    aimX: 31.5,
    aimDir: 1,
    power: 0,
    powerT: 0,
    ball: { ...BALL_START },
    from: { ...BALL_START },
    to: { x: 31.5, y: 10 },
    flight: 0,
    resultT: 0,
    goals: 0,
    taken: 0,
    settled: false,
  });

  useEffect(() => {
    if (!canvasRef.current) return;
    matrix.current = new Matrix(canvasRef.current, COLS, ROWS, CELL);
    setBest(readBest(ID));
    draw("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const newShot = () => {
    const st = s.current;
    st.ball = { ...BALL_START };
    st.aimX = POST_L + 2 + Math.random() * (POST_R - POST_L - 4);
    st.keeperPhase = Math.random() * Math.PI * 2;
    st.keeperSpeed = 1.6 + st.taken * 0.45;
    setOutcome(null);
    setPhase("aim");
  };

  const startRound = () => {
    Object.assign(s.current, { goals: 0, taken: 0, t: 0 });
    setResults([]);
    setAnnounce("");
    newShot();
  };

  const shoot = () => {
    const st = s.current;
    // Power sets height: soft shots stay low, too hard clears the bar.
    const height = st.power;
    st.from = { ...BALL_START };
    st.to = { x: st.aimX, y: LINE_Y - 1 - height * 16 };
    st.flight = 0;
    st.settled = false;
    setPhase("flight");
    playSound("tick");
  };

  const settle = () => {
    const st = s.current;
    let result: Outcome;
    if (st.to.y < BAR_Y) result = "over the bar";
    else if (st.to.x <= POST_L || st.to.x >= POST_R) result = "wide";
    // The keeper dives for anything near them except the top corners (a narrow
    // band of power just under the bar).
    else if (Math.abs(st.to.x - st.keeperX) <= KEEPER_REACH && st.to.y >= BAR_Y + 3) result = "saved";
    else if (st.power < 0.12 && Math.abs(st.to.x - st.keeperX) <= KEEPER_REACH + 3) result = "saved"; // a tame roller
    else result = "goal";

    const scored = result === "goal";
    st.taken += 1;
    if (scored) st.goals += 1;
    setResults((r) => [...r, scored]);
    setOutcome(result);
    setAnnounce(scored ? "Goal!" : `${result[0].toUpperCase()}${result.slice(1)}.`);
    playSound(scored ? "score" : "miss");
    st.resultT = 1.1;
    setPhase("result");
  };

  const finishRound = () => {
    const st = s.current;
    setPhase("over");
    if (st.goals > readBest(ID)) {
      writeBest(ID, st.goals);
      setBest(st.goals);
    }
    setAnnounce(`Round over. You scored ${st.goals} of ${SHOTS}.`);
  };

  const step = (dt: number) => {
    const st = s.current;
    st.t += dt;
    // The keeper never stops moving.
    const half = (POST_R - POST_L) / 2 - 3;
    st.keeperX = (POST_L + POST_R) / 2 + Math.sin(st.t * st.keeperSpeed + st.keeperPhase) * half;

    if (phase === "aim") {
      st.aimX += st.aimDir * 26 * dt;
      if (st.aimX > POST_R + 1) { st.aimX = POST_R + 1; st.aimDir = -1; }
      if (st.aimX < POST_L - 1) { st.aimX = POST_L - 1; st.aimDir = 1; }
    } else if (phase === "power") {
      st.powerT += dt;
      st.power = (1 - Math.cos(st.powerT * 3.2)) / 2; // 0 to 1 and back
    } else if (phase === "flight") {
      st.flight = Math.min(1, st.flight + dt / 0.45);
      const k = 1 - (1 - st.flight) ** 2;
      st.ball = {
        x: st.from.x + (st.to.x - st.from.x) * k,
        y: st.from.y + (st.to.y - st.from.y) * k,
      };
      // Guarded: the loop can run again before React switches phase.
      if (st.flight >= 1 && !st.settled) {
        st.settled = true;
        settle();
      }
    } else if (phase === "result") {
      st.resultT -= dt;
      if (st.resultT <= 0 && Number.isFinite(st.resultT)) {
        st.resultT = Infinity; // act once
        if (st.taken >= SHOTS) finishRound();
        else newShot();
      }
    }
    draw(phase);
  };

  const draw = (p: Phase) => {
    const m = matrix.current;
    if (!m) return;
    const st = s.current;
    m.clear();
    // Net
    for (let y = BAR_Y + 1; y < LINE_Y; y += 2) {
      for (let x = POST_L + 1; x < POST_R; x += 2) m.set(x, y, "rgba(255,255,255,0.14)");
    }
    // Frame
    for (let x = POST_L; x <= POST_R; x++) m.set(x, BAR_Y, COLORS.on);
    for (let y = BAR_Y; y <= LINE_Y; y++) {
      m.set(POST_L, y, COLORS.on);
      m.set(POST_R, y, COLORS.on);
    }
    // Pitch line and spot
    for (let x = 2; x < COLS - 2; x += 1) m.set(x, LINE_Y + 1, "rgba(255,255,255,0.22)");
    m.set(BALL_START.x, BALL_START.y + 2, COLORS.dim);
    // Keeper
    m.sprite(st.keeperX - 1, LINE_Y - 3, KEEPER, COLORS.mid);
    m.sprite(st.keeperX - 1, LINE_Y - 6, [".#."], COLORS.mid);
    // Aim marker and its dotted path
    if (p === "aim" || p === "power") {
      const target = { x: st.aimX, y: 12 };
      for (let i = 1; i < 8; i++) {
        const k = i / 8;
        m.set(BALL_START.x + (target.x - BALL_START.x) * k, BALL_START.y + (target.y - BALL_START.y) * k, COLORS.accentDim);
      }
      m.sprite(target.x - 1, target.y - 1, [".#.", "#.#", ".#."], COLORS.accent);
    }
    // Power bar on the right
    if (p === "power") {
      const h = Math.round(st.power * 12);
      for (let y = 0; y < 12; y++) {
        const color = y < h ? (y >= 11 ? COLORS.red : COLORS.accent) : "rgba(255,255,255,0.18)";
        m.set(COLS - 4, ROWS - 3 - y, color);
        m.set(COLS - 3, ROWS - 3 - y, color);
      }
    }
    // Ball
    m.sprite(st.ball.x - 0.5, st.ball.y - 0.5, ["##", "##"], COLORS.accent);
    m.render();
  };

  useFrameLoop(step, phase !== "ready" && phase !== "over");

  const act = () => {
    const st = s.current;
    if (phase === "ready" || phase === "over") startRound();
    else if (phase === "aim") {
      st.power = 0;
      st.powerT = 0;
      setPhase("power");
      playSound("tick");
    } else if (phase === "power") shoot();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) act();
    }
  };

  const prompt =
    phase === "aim" ? "Tap to aim" : phase === "power" ? "Tap to shoot" : null;

  return (
    <GameShell
      name="Penalty"
      instructions="Press Space or tap once to lock your aim, and again to lock power. Too much power goes over the bar."
      score={results.filter(Boolean).length}
      best={best}
      extra={
        <span className="inline-flex gap-1" aria-label={`Shot ${Math.min(results.length + 1, SHOTS)} of ${SHOTS}`}>
          {Array.from({ length: SHOTS }, (_, i) => (
            <span
              key={i}
              className={
                i >= results.length
                  ? "h-1.5 w-1.5 rounded-full border border-neutral-400"
                  : results[i]
                    ? "h-1.5 w-1.5 rounded-full bg-amber-400"
                    : "h-1.5 w-1.5 rounded-full bg-neutral-600"
              }
            />
          ))}
        </span>
      }
      message={
        phase === "ready" ? (
          <>
            <p className="font-medium">Five penalties. One keeper.</p>
            <p className="mt-1 text-xs text-neutral-300">Tap once to aim, again for power. Don&apos;t overhit it.</p>
            <p className="mt-3 text-xs text-amber-300">Tap or press Space to start</p>
          </>
        ) : phase === "over" ? (
          <>
            <p className="font-medium">
              {results.filter(Boolean).length} of {SHOTS} scored
            </p>
            <p className="mt-3 text-xs text-amber-300">Tap or press Space to go again</p>
          </>
        ) : phase === "result" && outcome ? (
          <p className={outcome === "goal" ? "text-lg font-semibold text-amber-300" : "text-base font-medium text-neutral-200"}>
            {outcome === "goal" ? "Goal!" : `${outcome[0].toUpperCase()}${outcome.slice(1)}`}
          </p>
        ) : null
      }
      announce={announce}
      onExit={onExit}
      onKeyDown={onKeyDown}
    >
      <canvas ref={canvasRef} className="block" onPointerDown={act} />
      {prompt && (
        <p className="pointer-events-none absolute bottom-1.5 left-2 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
          {prompt}
        </p>
      )}
    </GameShell>
  );
}
