/*
 * Voice for the Ask panel, fully in the browser with open-source models:
 *   - Whisper (whisper-base.en, about 77 MB) turns speech into text
 *   - Kokoro (Kokoro-82M, about 92 MB) reads answers aloud
 * Both run in Web Workers through Transformers.js, downloaded only when a
 * visitor first taps the mic or Listen, then cached by the browser. Nothing is
 * sent to a server: the audio never leaves the visitor's machine.
 *
 * The libraries load from jsDelivr's ESM build (pinned versions) inside the
 * workers, so they stay out of the site's bundle entirely.
 */

const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";
const KOKORO = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm";
const WHISPER_MODEL = "onnx-community/whisper-base.en";
const KOKORO_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const VOICE = "af_heart";

/** Download progress across all of a model's files, 0 to 1. */
export type Progress = (fraction: number) => void;

// Shared by both workers: forward download progress to the page. Small files
// (config, tokenizer) finish first, so progress is measured against the
// model's known size and never goes backwards; 1 is only sent once it's loaded.
const progressJs = (expectedBytes: number) => `
const files = new Map();
let last = 0;
const onProgress = (p) => {
  if (p.status !== "progress" || !p.total) return;
  files.set(p.file, [p.loaded, p.total]);
  let loaded = 0, total = 0;
  for (const [l, t] of files.values()) { loaded += l; total += t; }
  const fraction = Math.min(0.99, loaded / Math.max(total, ${expectedBytes}));
  if (fraction > last) { last = fraction; self.postMessage({ type: "progress", fraction }); }
};`;

const STT_WORKER = `
import { pipeline, env } from "${TRANSFORMERS}";
env.allowLocalModels = false;
${progressJs(78e6)}
let asr = null;
self.onmessage = async ({ data }) => {
  try {
    asr ??= await pipeline("automatic-speech-recognition", "${WHISPER_MODEL}", {
      dtype: "q8", device: "wasm", progress_callback: onProgress,
    });
    self.postMessage({ type: "ready" });
    const out = await asr(data.audio);
    self.postMessage({ type: "done", id: data.id, text: (out.text || "").trim() });
  } catch (err) {
    self.postMessage({ type: "error", id: data.id, message: String(err && err.message || err) });
  }
};`;

const TTS_WORKER = `
import { KokoroTTS } from "${KOKORO}";
${progressJs(93e6)}
let tts = null;
const cancelled = new Set();
self.onmessage = async ({ data }) => {
  if (data.type === "cancel") { cancelled.add(data.id); return; }
  try {
    tts ??= await KokoroTTS.from_pretrained("${KOKORO_MODEL}", {
      dtype: "q8", device: "wasm", progress_callback: onProgress,
    });
    self.postMessage({ type: "ready" });
    for (const sentence of data.sentences) {
      if (cancelled.has(data.id)) break;
      const out = await tts.generate(sentence, { voice: "${VOICE}" });
      if (cancelled.has(data.id)) break;
      self.postMessage({ type: "chunk", id: data.id, audio: out.audio, rate: out.sampling_rate }, [out.audio.buffer]);
    }
    self.postMessage({ type: "done", id: data.id });
  } catch (err) {
    self.postMessage({ type: "error", id: data.id, message: String(err && err.message || err) });
  }
};`;

function makeWorker(code: string): Worker {
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  return new Worker(url, { type: "module" });
}

let sttWorker: Worker | null = null;
let ttsWorker: Worker | null = null;
let nextId = 0;

export const voiceSupported = () =>
  typeof window !== "undefined" &&
  typeof Worker !== "undefined" &&
  typeof WebAssembly !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== "undefined";

// ------------------------------------------------------------------ recording

export interface Recording {
  /** Stops and returns 16 kHz mono samples, ready for Whisper. */
  stop: () => Promise<Float32Array>;
  cancel: () => void;
}

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start();
  const release = () => stream.getTracks().forEach((t) => t.stop());

  return {
    stop: () =>
      new Promise((resolve, reject) => {
        recorder.onstop = async () => {
          release();
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType });
            const ctx = new AudioContext({ sampleRate: 16000 });
            const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
            await ctx.close();
            // A copy: the AudioBuffer owns its data, and this one is transferred to the worker.
            resolve(new Float32Array(decoded.getChannelData(0)));
          } catch (err) {
            reject(err);
          }
        };
        recorder.stop();
      }),
    cancel: () => {
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
      release();
    },
  };
}

// ------------------------------------------------------------------ speech to text

export function transcribe(audio: Float32Array, onProgress: Progress): Promise<string> {
  sttWorker ??= makeWorker(STT_WORKER);
  const worker = sttWorker;
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === "progress") onProgress(data.fraction);
      else if (data.type === "ready") onProgress(1);
      else if (data.id === id) {
        worker.removeEventListener("message", onMessage);
        if (data.type === "done") resolve(data.text);
        else reject(new Error(data.message));
      }
    };
    worker.addEventListener("message", onMessage);
    worker.postMessage({ id, audio }, [audio.buffer]);
  });
}

// ------------------------------------------------------------------ text to speech

/** Site paths and leftovers that sound odd read aloud. */
function speakable(text: string): string[] {
  const clean = text
    .replace(/\s*\(?\/(?:projects\/[a-z0-9-]+|resume)\)?/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  // Sentence-sized pieces, so the first one plays while the rest are made.
  return clean.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
}

export interface Speech {
  /** Resolves when the last sentence has finished playing (or it was stopped). */
  done: Promise<void>;
  stop: () => void;
}

export function speak(text: string, onProgress: Progress): Speech {
  ttsWorker ??= makeWorker(TTS_WORKER);
  const worker = ttsWorker;
  const id = ++nextId;
  const ctx = new AudioContext();
  // Created from a click, so resuming is allowed; some browsers still start it suspended.
  ctx.resume().catch(() => {});
  let at = 0;
  let pending = 0;
  let finished = false;
  let stopped = false;
  let resolveDone: () => void = () => {};
  const done = new Promise<void>((r) => (resolveDone = r));

  const end = () => {
    worker.removeEventListener("message", onMessage);
    ctx.close().catch(() => {});
    resolveDone();
  };
  const maybeEnd = () => {
    if (finished && pending === 0) end();
  };

  const onMessage = ({ data }: MessageEvent) => {
    if (data.type === "progress") return onProgress(data.fraction);
    if (data.type === "ready") return onProgress(1);
    if (data.id !== id || stopped) return;
    if (data.type === "chunk") {
      const samples = data.audio as Float32Array;
      const buffer = ctx.createBuffer(1, samples.length, data.rate);
      buffer.copyToChannel(new Float32Array(samples), 0);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      at = Math.max(at, ctx.currentTime + 0.05);
      src.start(at);
      at += buffer.duration;
      pending++;
      src.onended = () => {
        pending--;
        maybeEnd();
      };
    } else {
      finished = true;
      maybeEnd();
    }
  };
  worker.addEventListener("message", onMessage);
  worker.postMessage({ id, sentences: speakable(text) });

  return {
    done,
    stop: () => {
      if (stopped) return;
      stopped = true;
      worker.postMessage({ type: "cancel", id });
      end();
    },
  };
}
