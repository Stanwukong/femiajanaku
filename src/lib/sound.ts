/*
 * Tiny interface sounds, synthesised with the Web Audio API (no files to load).
 * Off by default; the visitor turns them on and the choice is remembered.
 * Each play nudges the pitch a little at random, so repeated clicks don't sound
 * mechanical.
 */

export type SoundName = "toggle" | "copy" | "open" | "close" | "tick" | "hit" | "score" | "miss" | "hum";

const STORAGE_KEY = "sound-enabled";

let enabled = false;
let loaded = false;
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    enabled = window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    enabled = false;
  }
}

export function isSoundEnabled(): boolean {
  load();
  return enabled;
}

export function setSoundEnabled(value: boolean) {
  load();
  enabled = value;
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    // Private mode or storage blocked: the choice lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const jitter = (amount = 0.06) => 1 + (Math.random() * 2 - 1) * amount;

/** A short enveloped tone. */
function blip(
  ac: AudioContext,
  { freq, to, type = "sine", duration = 0.08, gain = 0.08, delay = 0 }: {
    freq: number;
    to?: number;
    type?: OscillatorType;
    duration?: number;
    gain?: number;
    delay?: number;
  }
) {
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/** A generator starting up: a low, slightly rough hum that swells and fades. */
function hum(ac: AudioContext) {
  const t = ac.currentTime;
  const duration = 1.6;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.35);
  g.gain.setValueAtTime(0.05, t + 1.0);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  g.connect(ac.destination);
  for (const [freq, type] of [
    [55, "sawtooth"],
    [110, "square"],
  ] as const) {
    const osc = ac.createOscillator();
    osc.type = type;
    // Spins up from a stall, like a generator catching.
    osc.frequency.setValueAtTime(freq * 0.6, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.45);
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 400;
    osc.connect(lp).connect(g);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }
}

/** Play a sound if sound is on. Safe to call anywhere; does nothing on the server. */
export function playSound(name: SoundName, { force = false } = {}) {
  if (!force && !isSoundEnabled()) return;
  const ac = audio();
  if (!ac) return;
  const j = jitter();
  switch (name) {
    case "toggle":
      blip(ac, { freq: 660 * j, to: 880 * j, duration: 0.07, type: "triangle" });
      break;
    case "copy":
      blip(ac, { freq: 880 * j, duration: 0.06, type: "triangle" });
      blip(ac, { freq: 1320 * j, duration: 0.08, type: "triangle", delay: 0.06 });
      break;
    case "open":
      blip(ac, { freq: 420 * j, to: 720 * j, duration: 0.12, gain: 0.06 });
      break;
    case "close":
      blip(ac, { freq: 640 * j, to: 360 * j, duration: 0.1, gain: 0.06 });
      break;
    case "tick":
      blip(ac, { freq: 1800 * j, duration: 0.025, type: "square", gain: 0.03 });
      break;
    case "hit":
      blip(ac, { freq: 300 * j, to: 90, duration: 0.12, type: "square", gain: 0.05 });
      break;
    case "score":
      blip(ac, { freq: 660 * j, duration: 0.08, type: "triangle" });
      blip(ac, { freq: 990 * j, duration: 0.12, type: "triangle", delay: 0.08 });
      break;
    case "miss":
      blip(ac, { freq: 220 * j, to: 110, duration: 0.25, type: "sawtooth", gain: 0.04 });
      break;
    case "hum":
      hum(ac);
      break;
  }
}
