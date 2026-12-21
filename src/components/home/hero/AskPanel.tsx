"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Copy,
  CornerDownLeft,
  FileDown,
  History,
  Loader2,
  Mail,
  MapPin,
  Mic,
  RotateCw,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  FALLBACK,
  PRESETS,
  presetAnswer,
  routeQuestion,
  type Answer,
  type PresetId,
} from "@/lib/ask/answers";
import { checkRoleFit, YEARS_OF_EXPERIENCE, type FitMatch } from "@/lib/ask/roleFit";
import {
  ago,
  clearHistory,
  findAnswer,
  keyFor,
  readHistory,
  saveAnswer,
  type SavedAnswer,
  type SavedMode,
} from "@/lib/ask/history";
import { paragraphsOf, splitShow, visibleWhileStreaming } from "@/lib/ask/show";
import { runTour } from "@/lib/ask/tour";
import { pitchAsEmail, printPitch } from "@/lib/ask/pitch";
import { useLenis } from "@/components/layout/SmoothScroll";
import { islandClear, islandStatus } from "@/lib/island-bus";
import { PROJECTS } from "@/data/projects";
import { speak, startRecording, transcribe, voiceSupported, type Recording, type Speech } from "@/lib/voice/engine";
import { SITE } from "@/data/site";
import { cn } from "@/lib/utils";

interface AskPanelProps {
  id: string;
  onClose: () => void;
  /** The tile that opened the panel: clicks on it are not "outside". */
  anchorRef: React.RefObject<HTMLElement | null>;
}

interface Run {
  kind: SavedMode;
  question: string;
  steps: { name: string; done: boolean }[];
  typed: string[];
  answer: Answer;
  matches?: FitMatch[];
  /** Project slugs the answer pointed at, for the page tour. */
  show: string[];
  finished: boolean;
  /** Answered by the model (true) or from the scripted answers (false). */
  live: boolean;
  /** Set when this answer came from the visitor's saved history. */
  savedAt?: number;
  /** What to send to ask again, bypassing the saved answer. */
  retry?: () => void;
}

type Turn = { role: "user" | "assistant"; text: string };

interface Interview {
  turns: Turn[];
  /** The interviewer's reply as it streams in. */
  pending: string | null;
  done: boolean;
  failed: boolean;
  show: string[];
}

interface Note {
  conversation: string;
  draft: string;
  drafting: boolean;
  email: string;
  name: string;
  website: string;
  status: "idle" | "sending" | "sent" | "error" | "unavailable";
}

type Mode = "ask" | "fit" | "interview" | "note";

/** The role chips that start an interview, and how they're phrased to the model. */
const ROLES = [
  { label: "Frontend", text: "We're hiring a frontend engineer." },
  { label: "AI and agents", text: "We're hiring an engineer to build AI features and agents." },
  { label: "Fullstack", text: "We're hiring a fullstack engineer." },
  { label: "Something else", text: "We're hiring an engineer, the role is still taking shape." },
];
/** The role, then three answers. Matches INTERVIEW_ANSWERS on the server. */
const INTERVIEW_ANSWERS = 4;

// ---------------------------------------------------------------- narration
// While the agent works, the island says what it's doing: reading the CV or
// the job description, then each project as the answer cites it.

const PROJECT_NAMES = new Map(PROJECTS.map((p) => [p.slug, p.name]));

function narrate(text: string, done = false) {
  islandStatus({ id: "agent", text, icon: done ? "check" : "eye", ttl: done ? 2500 : undefined });
}

/** Narrates each project the first time the streaming text links to it. */
function narrateCitations(text: string, seen: Set<string>) {
  for (const m of text.matchAll(/\/projects\/([a-z0-9-]+)/g)) {
    const slug = m[1];
    if (seen.has(slug) || !PROJECT_NAMES.has(slug)) continue;
    seen.add(slug);
    narrate(`Reading the ${PROJECT_NAMES.get(slug)} case study`);
  }
}

/** Longest a voice question can run before recording stops by itself. */
const MAX_RECORDING_MS = 20_000;

type VoiceState =
  | { state: "idle" }
  | { state: "recording" }
  | { state: "loading"; progress: number }
  | { state: "transcribing" }
  | { state: "error"; message: string };

type Speaking = { key: string; state: "loading" | "playing"; progress: number } | null;

/** Turn site paths the model mentions (/projects/apperio, /resume) into links. */
function Linkified({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const parts = text.replace(/\*\*|__/g, "").split(/(\/(?:projects\/[a-z0-9-]+|resume)\b)/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Link
            key={i}
            href={part}
            onClick={onNavigate}
            className="text-amber-300 underline decoration-amber-300/40 underline-offset-2 hover:text-amber-200"
          >
            {part}
          </Link>
        ) : (
          part
        ),
      )}
    </>
  );
}

const STEP_MS = 420;
const CHARS_PER_FRAME = 3;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/**
 * POST to /api/ask and hand back the text as it streams. Resolves to the full
 * text, or null if the route isn't available (no key, over the limit, offline)
 * or the run was superseded.
 */
async function postStream(
  payload: Record<string, unknown>,
  onText: (text: string) => void,
  alive: () => boolean,
): Promise<string | null> {
  let res: Response | undefined;
  try {
    res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return null;
  }
  if (!alive() || !res.ok || !res.body) return null;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (!alive()) {
      reader.cancel().catch(() => {});
      return null;
    }
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  return text.trim() ? text : null;
}

function fitAnswer(jd: string): { answer: Answer; matches: FitMatch[] } {
  const fit = checkRoleFit(jd);
  const steps = ["read_jd", "search_projects", "read_cv", "compare"];
  if (fit.empty) {
    return {
      matches: [],
      answer: {
        steps,
        text: [
          "I couldn't pick out any skills from that. Paste the requirements part of the posting and try again.",
        ],
      },
    };
  }
  const total = fit.matches.length + fit.gaps.length;
  const text = [
    `The posting mentions ${total} skill${total === 1 ? "" : "s"} I can check. Femi has shipped work using ${fit.matches.length} of them. Each one links to the proof below.`,
  ];
  if (fit.yearsAsked !== null) {
    text.push(
      fit.yearsAsked > YEARS_OF_EXPERIENCE
        ? `It asks for ${fit.yearsAsked}+ years. Femi has ${YEARS_OF_EXPERIENCE}+, so on paper that's a stretch; the projects are the best guide to his level.`
        : `It asks for ${fit.yearsAsked}+ years. Femi has ${YEARS_OF_EXPERIENCE}+.`
    );
  }
  if (fit.gaps.length) {
    text.push(`Where he has less to show: ${fit.gaps.join(", ")}.`);
  }
  text.push("This is a keyword check against his CV and projects, not a model, so treat it as a starting point.");
  return { answer: { steps, text }, matches: fit.matches };
}

const actionBtn =
  "inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-neutral-200 transition-[background-color,transform] duration-150 hover:bg-white/10 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400";
const field =
  "w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/60 focus:outline-none";

/**
 * The panel behind the hero's terminal tile. Visitors can ask about Femi,
 * check a role's fit or turn it into a pitch to forward, get interviewed about
 * their own team, take a guided tour of the projects an answer mentions, and
 * pass Femi a note the agent drafts from the conversation.
 */
export default function AskPanel({ id, onClose, anchorRef }: AskPanelProps) {
  const router = useRouter();
  const lenis = useLenis();
  const panelRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const jdRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const runId = useRef(0);
  const [run, setRun] = useState<Run | null>(null);
  const [mode, setMode] = useState<Mode>("ask");
  const [question, setQuestion] = useState("");
  const [jd, setJd] = useState("");
  const [view, setView] = useState<"ask" | "history">("ask");
  const [history, setHistory] = useState<SavedAnswer[]>([]);
  const [interview, setInterview] = useState<Interview | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [copied, setCopied] = useState(false);
  const [voice, setVoice] = useState<VoiceState>({ state: "idle" });
  const [speaking, setSpeaking] = useState<Speaking>(null);
  const recordingRef = useRef<Recording | null>(null);
  const recordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechRef = useRef<Speech | null>(null);
  const [canVoice, setCanVoice] = useState(false);
  useEffect(() => setCanVoice(voiceSupported()), []);

  useEffect(() => setHistory(readHistory()), []);
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Focus the first question when the panel opens.
  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  useEffect(() => {
    if (mode === "fit") jdRef.current?.focus();
  }, [mode]);

  // Escape or a click outside closes the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [onClose, anchorRef]);

  // Stop any stream, recording or speech in flight when the panel closes.
  useEffect(
    () => () => {
      runId.current++;
      recordingRef.current?.cancel();
      speechRef.current?.stop();
      if (recordTimer.current) clearTimeout(recordTimer.current);
      islandClear("agent");
    },
    [],
  );

  /** Plays a scripted answer: the steps tick, then the text types out. */
  const stream = useCallback(
    async (kind: SavedMode, q: string, answer: Answer, matches?: FitMatch[]) => {
      const my = ++runId.current;
      const alive = () => runId.current === my;
      const base: Run = {
        kind,
        question: q,
        steps: answer.steps.map((name) => ({ name, done: false })),
        typed: [],
        answer,
        matches,
        show: [],
        finished: false,
        live: false,
      };

      if (reduced) {
        setRun({
          ...base,
          steps: base.steps.map((s) => ({ ...s, done: true })),
          typed: answer.text,
          finished: true,
        });
        return;
      }

      setRun(base);
      for (let i = 0; i < base.steps.length; i++) {
        await wait(STEP_MS);
        if (!alive()) return;
        setRun((r) =>
          r && { ...r, steps: r.steps.map((s, j) => (j <= i ? { ...s, done: true } : s)) }
        );
      }

      for (let p = 0; p < answer.text.length; p++) {
        const full = answer.text[p];
        for (let n = 0; n <= full.length; n += CHARS_PER_FRAME) {
          await nextFrame();
          if (!alive()) return;
          setRun((r) => {
            if (!r) return r;
            const typed = r.typed.slice(0, p);
            typed[p] = full.slice(0, n);
            return { ...r, typed };
          });
        }
        setRun((r) => {
          if (!r) return r;
          const typed = r.typed.slice(0, p);
          typed[p] = full;
          return { ...r, typed };
        });
      }
      if (alive()) setRun((r) => r && { ...r, finished: true });
    },
    [reduced]
  );

  /**
   * Ask the model and stream its answer in. A question asked before in this
   * browser shows the saved answer instead. If the route isn't available, the
   * scripted answer plays so the panel always says something useful.
   */
  const live = useCallback(
    async (
      kind: SavedMode,
      q: string,
      payload: { mode: SavedMode; question?: string; jd?: string },
      fallback: Answer,
      steps: string[],
      matches?: FitMatch[],
      force = false,
    ): Promise<void> => {
      const my = ++runId.current;
      const alive = () => runId.current === my;
      const input = (kind === "ask" ? payload.question : payload.jd) ?? q;
      const key = keyFor(kind, input);
      const retry = () => void live(kind, q, payload, fallback, steps, matches, true);
      setMode(kind === "ask" ? "ask" : "fit");
      setNote(null);

      const saved = force ? undefined : findAnswer(key);
      if (saved) {
        setRun({
          kind,
          question: q,
          steps: steps.map((name) => ({ name, done: true })),
          typed: saved.paragraphs,
          answer: { steps, text: saved.paragraphs, links: saved.links },
          matches: saved.matches,
          show: saved.show ?? [],
          finished: true,
          live: true,
          savedAt: saved.at,
          retry,
        });
        return;
      }

      setRun({
        kind,
        question: q,
        steps: steps.map((name) => ({ name, done: false })),
        typed: [],
        answer: { steps, text: [], links: fallback.links },
        matches,
        show: [],
        finished: false,
        live: true,
      });

      narrate(kind === "ask" ? "Reading Femi's CV" : "Reading the brief");
      const cited = new Set<string>();
      let first = true;
      const text = await postStream(
        payload,
        (t) => {
          narrateCitations(t, cited);
          const wasFirst = first;
          first = false;
          setRun((r) =>
            r && {
              ...r,
              steps: wasFirst ? r.steps.map((s) => ({ ...s, done: true })) : r.steps,
              typed: paragraphsOf(visibleWhileStreaming(t)),
            },
          );
        },
        alive,
      );
      if (!alive()) return;
      if (text === null) {
        islandClear("agent");
        stream(kind, q, fallback, matches);
        return;
      }
      narrate(kind === "pitch" ? "Pitch ready" : "Answer ready", true);
      const { body, show } = splitShow(text);
      const paragraphs = paragraphsOf(body);
      setRun((r) =>
        r && { ...r, steps: r.steps.map((s) => ({ ...s, done: true })), typed: paragraphs, show, finished: true, retry },
      );
      setHistory(
        saveAnswer({
          key,
          mode: kind,
          question: q,
          paragraphs,
          matches,
          links: fallback.links,
          jdPreview: kind === "ask" ? undefined : input.slice(0, 90),
          show,
          at: Date.now(),
        }),
      );
    },
    [stream],
  );

  const showSaved = (a: SavedAnswer) => {
    runId.current++;
    setView("ask");
    setMode(a.mode === "ask" ? "ask" : "fit");
    setInterview(null);
    setNote(null);
    setRun({
      kind: a.mode,
      question: a.question,
      steps: [],
      typed: a.paragraphs,
      answer: { steps: [], text: a.paragraphs, links: a.links },
      matches: a.matches,
      show: a.show ?? [],
      finished: true,
      live: true,
      savedAt: a.at,
    });
  };

  const ask = (pid: PresetId, label: string) => {
    setInterview(null);
    if (pid === "fit") {
      runId.current++;
      setRun(null);
      setNote(null);
      setMode("fit");
      return;
    }
    live("ask", label, { mode: "ask", question: label }, presetAnswer(pid), ["read_cv"]);
  };

  // ---------------------------------------------------------------- interview

  const interviewing = mode === "interview" && interview && !interview.done && !interview.failed;
  const answersGiven = interview?.turns.filter((t) => t.role === "user").length ?? 0;

  const sendTurns = async (turns: Turn[]) => {
    const my = ++runId.current;
    const alive = () => runId.current === my;
    setInterview((iv) => ({ turns, pending: "", done: false, failed: false, show: iv?.show ?? [] }));
    const wrapping = turns.filter((t) => t.role === "user").length >= INTERVIEW_ANSWERS;
    narrate(wrapping ? "Matching your team to Femi's work" : "Thinking about your answer");
    const cited = new Set<string>();
    const text = await postStream(
      { mode: "interview", turns },
      (t) => {
        narrateCitations(t, cited);
        setInterview((iv) => iv && { ...iv, pending: visibleWhileStreaming(t) });
      },
      alive,
    );
    if (!alive()) return;
    if (text === null) {
      islandClear("agent");
      setInterview((iv) => iv && { ...iv, pending: null, failed: true });
      return;
    }
    const { body, show } = splitShow(text);
    const done = wrapping;
    if (done) narrate("Your read is ready", true);
    else islandClear("agent");
    setInterview({ turns: [...turns, { role: "assistant", text: body }], pending: null, done, failed: false, show });
    if (!done) inputRef.current?.focus();
  };

  const startInterview = () => {
    runId.current++;
    setRun(null);
    setNote(null);
    setInterview(null);
    setMode("interview");
  };

  // ---------------------------------------------------------------- note

  const conversationText = (): string => {
    if (mode === "interview" && interview) {
      return interview.turns.map((t) => `${t.role === "user" ? "Visitor" : "Agent"}: ${t.text}`).join("\n\n");
    }
    if (run) return `Visitor asked: ${run.question}\n\nAgent answered: ${run.typed.join("\n\n")}`;
    return "";
  };

  const openNote = async () => {
    const conversation = conversationText().slice(0, 4000);
    const my = ++runId.current;
    const alive = () => runId.current === my;
    setNote({ conversation, draft: "", drafting: true, email: "", name: "", website: "", status: "idle" });
    setMode("note");
    narrate("Drafting your note");
    const text = await postStream(
      { mode: "draft", conversation },
      (t) => setNote((n) => n && { ...n, draft: t.trim() }),
      alive,
    );
    if (!alive()) return;
    if (text) narrate("Draft ready", true);
    else islandClear("agent");
    setNote((n) => n && { ...n, draft: (text ?? n.draft).trim(), drafting: false });
  };

  const sendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note || note.status === "sending") return;
    setNote({ ...note, status: "sending" });
    let status: Note["status"] = "error";
    try {
      const res = await fetch("/api/note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: note.email,
          name: note.name,
          message: note.draft,
          conversation: note.conversation,
          website: note.website,
        }),
      });
      status = res.ok ? "sent" : res.status === 503 ? "unavailable" : "error";
    } catch {
      // offline: error
    }
    setNote((n) => n && { ...n, status });
  };

  const mailto = (n: Note) =>
    `mailto:${SITE.email}?subject=${encodeURIComponent("Hello from your portfolio")}&body=${encodeURIComponent(n.draft)}`;

  // ---------------------------------------------------------------- actions

  const startTour = (slugs: string[]) => {
    const scrollTo = (el: HTMLElement) => {
      const offset = -Math.max(80, (window.innerHeight - el.offsetHeight) / 2);
      if (lenis) lenis.scrollTo(el, { offset });
      else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    };
    onClose();
    // After the panel has closed and focus has gone back to the tile.
    setTimeout(() => {
      if (!runTour(slugs, scrollTo).found) router.push(`/projects/${slugs[0]}`);
    }, 60);
  };

  const copyPitch = async (paragraphs: string[]) => {
    try {
      await navigator.clipboard.writeText(pitchAsEmail(paragraphs));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: nothing to do; the text is on screen to select.
    }
  };

  /** Show me / copy / PDF / note buttons under a finished answer. */
  const Actions = ({ show, pitch, say }: { show: string[]; pitch?: string[]; say: string }) => (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
      {canVoice && <ListenButton text={say} />}
      {show.length > 0 && (
        <button type="button" onClick={() => startTour(show)} className={cn(actionBtn, "border-amber-400/40 text-amber-200")}>
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Show me on the page
        </button>
      )}
      {pitch && (
        <>
          <button type="button" onClick={() => copyPitch(pitch)} className={actionBtn}>
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copied" : "Copy as email"}
          </button>
          <button type="button" onClick={() => printPitch(pitch)} className={actionBtn}>
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Save as PDF
          </button>
        </>
      )}
      <button type="button" onClick={openNote} className={actionBtn}>
        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
        Pass a note to Femi
      </button>
    </div>
  );

  // ---------------------------------------------------------------- forms

  /** Sends a question, or an interview answer. Returns false if it has to wait. */
  const submit = (q: string): boolean => {
    if (!q) return false;
    // Still replying: keep what they typed and let them send it once it's done.
    if (interviewing && interview.pending !== null) return false;
    setQuestion("");
    if (interviewing) {
      sendTurns([...interview.turns, { role: "user", text: q.slice(0, 600) }]);
      return true;
    }
    setInterview(null);
    const pid = routeQuestion(q);
    if (pid === "fit") {
      ask("fit", q);
      return true;
    }
    live("ask", q, { mode: "ask", question: q.slice(0, 500) }, pid ? presetAnswer(pid) : FALLBACK, ["read_cv"]);
    return true;
  };
  // Voice finishes after an await, so it calls the latest submit through a ref.
  const submitRef = useRef(submit);
  submitRef.current = submit;

  const onAsk = (e: React.FormEvent) => {
    e.preventDefault();
    submit(question.trim());
  };

  // ---------------------------------------------------------------- voice

  const stopRecording = async () => {
    const rec = recordingRef.current;
    if (!rec) return;
    recordingRef.current = null;
    if (recordTimer.current) clearTimeout(recordTimer.current);
    setVoice({ state: "transcribing" });
    try {
      const audio = await rec.stop();
      let loading = false;
      const text = await transcribe(audio, (p) => {
        if (p < 1) {
          loading = true;
          setVoice({ state: "loading", progress: p });
        } else if (loading) {
          setVoice({ state: "transcribing" });
        }
      });
      setVoice({ state: "idle" });
      if (!text || /^\[.*\]$/.test(text)) {
        setVoice({ state: "error", message: "I didn't catch that. Try again, a little closer to the mic." });
        return;
      }
      // Can't send yet (still replying): leave it in the box to send.
      if (!submitRef.current(text)) setQuestion(text);
    } catch {
      setVoice({ state: "error", message: "Voice didn't work in this browser. Typing works too." });
    }
  };

  const toggleRecording = async () => {
    if (voice.state === "recording") return stopRecording();
    if (voice.state === "loading" || voice.state === "transcribing") return;
    speechRef.current?.stop();
    try {
      recordingRef.current = await startRecording();
      setVoice({ state: "recording" });
      recordTimer.current = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch {
      setVoice({ state: "error", message: "I couldn't use the microphone. Check the browser's permission." });
    }
  };

  const toggleSpeech = (key: string, text: string) => {
    if (speaking?.key === key) {
      speechRef.current?.stop();
      speechRef.current = null;
      setSpeaking(null);
      return;
    }
    speechRef.current?.stop();
    setSpeaking({ key, state: "playing", progress: 1 });
    const speech = speak(text, (p) =>
      setSpeaking((s) => (s && s.key === key ? { ...s, state: p < 1 ? "loading" : "playing", progress: p } : s)),
    );
    speechRef.current = speech;
    speech.done.then(() => {
      if (speechRef.current === speech) {
        speechRef.current = null;
        setSpeaking(null);
      }
    });
  };

  function ListenButton({ text }: { text: string }) {
    const key = text.slice(0, 80);
    const mine = speaking?.key === key ? speaking : null;
    return (
      <button type="button" onClick={() => toggleSpeech(key, text)} className={actionBtn} aria-pressed={!!mine}>
        {mine ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
        {!mine ? "Listen" : mine.state === "loading" ? `Loading voice ${Math.round(mine.progress * 100)}%` : "Stop"}
      </button>
    );
  }

  const runFit = (kind: "fit" | "pitch") => {
    if (!jd.trim()) {
      jdRef.current?.focus();
      return;
    }
    const { answer, matches } = fitAnswer(jd);
    live(
      kind,
      kind === "fit" ? "Is he a fit for this role?" : "A pitch for this role",
      { mode: kind, jd: jd.slice(0, 8000) },
      answer,
      kind === "fit" ? ["read_jd", "read_cv", "compare"] : ["read_jd", "read_cv", "write_pitch"],
      matches,
    );
  };

  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-label="Ask about Femi"
      className={cn(
        "absolute left-0 top-full z-30 mt-3 w-full max-w-xl overflow-hidden rounded-2xl",
        "border border-white/10 bg-neutral-950 text-neutral-100 shadow-2xl",
        "font-body text-sm",
        !reduced && "origin-top-left animate-in fade-in zoom-in-95 duration-200"
      )}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <p className="font-mono text-xs text-neutral-400">
          <span className="text-amber-400">~/femi</span>{" "}
          {view === "history" ? "history" : mode === "interview" ? "interview" : mode === "note" ? "note" : "ask"}
        </p>
        <div className="flex items-center gap-1">
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setView((v) => (v === "history" ? "ask" : "history"))}
              aria-pressed={view === "history"}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-neutral-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              {view === "history" ? "Back" : `Your answers (${history.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="max-h-[min(30rem,62vh)] overflow-y-auto px-4 py-4">
        {view === "history" ? (
          <div>
            <p className="mb-3 text-xs text-neutral-400">
              Everything you&apos;ve asked, saved in this browser only. Pick one to read it again.
            </p>
            <ul className="space-y-1">
              {history.map((a) => (
                <li key={a.key}>
                  <button
                    type="button"
                    onClick={() => showSaved(a)}
                    className="flex w-full items-baseline justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-neutral-100">{a.question}</span>
                      {a.jdPreview && (
                        <span className="block truncate text-xs text-neutral-400">{a.jdPreview}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-neutral-400">{ago(a.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                clearHistory();
                setHistory([]);
                setView("ask");
              }}
              className="mt-3 text-xs text-neutral-400 underline decoration-white/20 underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              Clear saved answers
            </button>
          </div>
        ) : (
          <>
            <ul className="flex flex-wrap gap-2" aria-label="Suggested questions">
              {PRESETS.map((p, i) => (
                <li key={p.id}>
                  <button
                    ref={i === 0 ? firstRef : undefined}
                    type="button"
                    onClick={() => ask(p.id, p.question)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400",
                      p.id === "fit"
                        ? "border-amber-400/40 text-amber-300 hover:bg-amber-400/10"
                        : "border-white/15 text-neutral-200 hover:bg-white/10"
                    )}
                  >
                    {p.question}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={startInterview}
                  aria-pressed={mode === "interview"}
                  className="rounded-full border border-amber-400/40 px-3 py-1.5 text-xs text-amber-300 transition-[background-color,transform] duration-150 hover:bg-amber-400/10 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  Interview me about my team
                </button>
              </li>
            </ul>

            {mode === "fit" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runFit("fit");
                }}
                className="mt-4 space-y-2"
              >
                <label htmlFor={`${id}-jd`} className="block text-xs text-neutral-400">
                  Paste a job description or project brief. It&apos;s sent to Claude to compare with my CV, and it isn&apos;t stored.
                </label>
                <textarea
                  ref={jdRef}
                  id={`${id}-jd`}
                  value={jd}
                  onChange={(e) => setJd(e.target.value)}
                  rows={5}
                  placeholder="We need someone to build an AI support agent on our Next.js app..."
                  className={cn(field, "resize-none")}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="rounded-full bg-amber-400 px-4 py-1.5 text-xs font-medium text-neutral-950 transition-transform duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                  >
                    Check the fit
                  </button>
                  <button type="button" onClick={() => runFit("pitch")} className={actionBtn}>
                    Write a pitch I can forward
                  </button>
                </div>
              </form>
            )}

            {mode === "interview" && (
              <div className="mt-5" aria-live="polite" aria-busy={interview?.pending != null}>
                {!interview ? (
                  <>
                    <p className="text-neutral-200">
                      Tell me about your team and I&apos;ll show you where Femi would help. Three quick questions.
                      First, what are you hiring for?
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {ROLES.map((r) => (
                        <li key={r.label}>
                          <button
                            type="button"
                            onClick={() => sendTurns([{ role: "user", text: r.text }])}
                            className={actionBtn}
                          >
                            {r.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <ol className="space-y-3">
                      {interview.turns.map((t, i) => (
                        <li
                          key={i}
                          className={cn(
                            "max-w-[90%] rounded-2xl px-3 py-2 leading-relaxed",
                            t.role === "user"
                              ? "ml-auto rounded-br-md bg-amber-400/15 text-amber-50"
                              : "rounded-bl-md bg-white/[0.06] text-neutral-100"
                          )}
                        >
                          <span className="sr-only">{t.role === "user" ? "You: " : "Agent: "}</span>
                          {t.role === "user"
                            ? t.text
                            : paragraphsOf(t.text).map((p, j) => (
                                <p key={j} className={j ? "mt-2" : ""}>
                                  <Linkified text={p} onNavigate={onClose} />
                                </p>
                              ))}
                        </li>
                      ))}
                      {interview.pending !== null && (
                        <li className="max-w-[90%] rounded-2xl rounded-bl-md bg-white/[0.06] px-3 py-2 leading-relaxed text-neutral-100">
                          {interview.pending || (
                            <Loader2 className="h-4 w-4 animate-spin text-neutral-400 motion-reduce:animate-none" aria-label="Thinking" />
                          )}
                        </li>
                      )}
                    </ol>
                    {interview.failed && (
                      <p className="mt-3 text-xs text-neutral-300">
                        The interviewer isn&apos;t available right now. Try the questions above, or email{" "}
                        <a href={`mailto:${SITE.email}`} className="text-amber-300 underline underline-offset-2">
                          {SITE.email}
                        </a>
                        .
                      </p>
                    )}
                    {interviewing && interview.pending === null && (
                      <p className="mt-3 text-xs text-neutral-400">
                        Question {answersGiven} of {INTERVIEW_ANSWERS - 1}. Answer below.
                      </p>
                    )}
                    {interview.done && (
                      <Actions
                        show={interview.show}
                        say={interview.turns.filter((t) => t.role === "assistant").pop()?.text ?? ""}
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {mode === "note" && note && (
              <form onSubmit={sendNote} className="mt-5 space-y-2">
                {note.status === "sent" ? (
                  <p className="flex items-start gap-2 text-neutral-100" role="status">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                    Sent. Femi will reply to {note.email}.
                  </p>
                ) : (
                  <>
                    <label htmlFor={`${id}-note`} className="block text-xs text-neutral-400">
                      {note.drafting ? "Drafting a note from your conversation..." : "Here's a draft from your conversation. Edit it as you like."}
                    </label>
                    <textarea
                      id={`${id}-note`}
                      value={note.draft}
                      onChange={(e) => setNote({ ...note, draft: e.target.value })}
                      readOnly={note.drafting}
                      rows={5}
                      maxLength={2000}
                      placeholder="Hi Femi, ..."
                      className={cn(field, "resize-none")}
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block">
                        <span className="sr-only">Your email (required)</span>
                        <input
                          type="email"
                          required
                          value={note.email}
                          onChange={(e) => setNote({ ...note, email: e.target.value })}
                          placeholder="Your email"
                          autoComplete="email"
                          className={field}
                        />
                      </label>
                      <label className="block">
                        <span className="sr-only">Your name (optional)</span>
                        <input
                          value={note.name}
                          onChange={(e) => setNote({ ...note, name: e.target.value })}
                          placeholder="Your name (optional)"
                          autoComplete="name"
                          className={field}
                        />
                      </label>
                    </div>
                    {/* Honeypot for bots: hidden from people and screen readers. */}
                    <input
                      tabIndex={-1}
                      aria-hidden="true"
                      autoComplete="off"
                      value={note.website}
                      onChange={(e) => setNote({ ...note, website: e.target.value })}
                      className="absolute -left-[9999px] h-0 w-0 opacity-0"
                      name="website"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={note.drafting || note.status === "sending" || !note.draft.trim()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-1.5 text-xs font-medium text-neutral-950 transition-transform duration-150 active:scale-[0.97] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                      >
                        {note.status === "sending" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                        Send to Femi
                      </button>
                      <span className="text-[11px] text-neutral-400">The note and this conversation go to Femi by email.</span>
                    </div>
                    {(note.status === "unavailable" || note.status === "error") && (
                      <p className="text-xs text-neutral-300" role="alert">
                        {note.status === "unavailable" ? "Sending from here isn't set up yet." : "That didn't send."}{" "}
                        <a href={mailto(note)} className="text-amber-300 underline underline-offset-2">
                          Open it in your email app
                        </a>{" "}
                        instead.
                      </p>
                    )}
                  </>
                )}
              </form>
            )}

            {run && (mode === "ask" || mode === "fit") && (
              <div className="mt-5" aria-live="polite" aria-busy={!run.finished}>
                <p className="mb-3 text-neutral-400">
                  <span className="sr-only">You asked: </span>
                  {run.question}
                </p>
                <ol className="mb-3 space-y-1 font-mono text-xs" aria-label="Steps">
                  {run.steps.map((s) => (
                    <li key={s.name} className="flex items-center gap-2 text-neutral-400">
                      {s.done ? (
                        <Check className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      ) : (
                        <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      )}
                      <span>
                        <span className="text-neutral-400/80">tool_call:</span> {s.name}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className={cn("space-y-2 leading-relaxed text-neutral-100", run.kind === "pitch" && "rounded-xl bg-white/[0.04] p-3")}>
                  {run.typed.map((t, i) => (
                    <p key={i} className={run.kind === "pitch" && i === 0 ? "font-display text-base font-medium text-white" : undefined}>
                      {run.live ? <Linkified text={t} onNavigate={onClose} /> : t}
                    </p>
                  ))}
                </div>

                {run.finished && run.savedAt && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
                    <span>Saved answer from {ago(run.savedAt)}.</span>
                    {run.retry && (
                      <button
                        type="button"
                        onClick={run.retry}
                        className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        Ask again
                      </button>
                    )}
                  </p>
                )}

                {run.finished && run.kind === "fit" && run.matches && run.matches.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-white/10 pt-3">
                    {run.matches.map((m) => (
                      <li key={m.skill} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="font-medium text-amber-300">{m.skill}</span>
                        {m.evidence.map((ev) => (
                          <Link
                            key={ev.label}
                            href={ev.href}
                            onClick={onClose}
                            className="text-xs text-neutral-300 underline decoration-white/25 underline-offset-2 hover:text-white hover:decoration-amber-400"
                          >
                            {ev.label}
                          </Link>
                        ))}
                      </li>
                    ))}
                  </ul>
                )}

                {run.finished && run.answer.links && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {run.answer.links.map((l) => (
                      <a
                        key={l.label}
                        href={l.href}
                        className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200"
                      >
                        {l.label}
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}

                {run.finished && run.live && (
                  <Actions show={run.show} pitch={run.kind === "pitch" ? run.typed : undefined} say={run.typed.join(" ")} />
                )}
              </div>
            )}
          </>
        )}
      </div>

      <form onSubmit={onAsk} className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5">
        <label htmlFor={`${id}-q`} className="sr-only">
          {interviewing ? "Your answer" : "Ask your own question"}
        </label>
        <span className="font-mono text-xs text-amber-400" aria-hidden="true">
          &gt;
        </span>
        <input
          ref={inputRef}
          id={`${id}-q`}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={interviewing ? "Your answer" : "Ask your own question"}
          maxLength={interviewing ? 600 : 500}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-1 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
        />
        {canVoice && (
          <button
            type="button"
            onClick={toggleRecording}
            aria-pressed={voice.state === "recording"}
            aria-label={voice.state === "recording" ? "Stop and send" : "Ask out loud"}
            data-tooltip={voice.state === "idle" ? "Speak your question" : undefined}
            disabled={voice.state === "loading" || voice.state === "transcribing"}
            className={cn(
              "relative rounded-md p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 disabled:opacity-60",
              voice.state === "recording" ? "text-red-400" : "text-neutral-400 hover:text-white"
            )}
          >
            {voice.state === "loading" || voice.state === "transcribing" ? (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
            {voice.state === "recording" && (
              <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-red-500 motion-safe:animate-pulse" aria-hidden="true" />
            )}
          </button>
        )}
        <button
          type="submit"
          aria-label={interviewing ? "Send answer" : "Ask"}
          className="rounded-md p-1 text-neutral-400 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <CornerDownLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
      <p className="px-4 pb-3 text-[11px] text-neutral-400" aria-live="polite">
        {voice.state === "recording"
          ? "Listening. Tap the mic again to send."
          : voice.state === "loading"
            ? `Downloading the speech model, ${Math.round(voice.progress * 100)}%. First time only; it runs in your browser.`
            : voice.state === "transcribing"
              ? "Turning your voice into text, on your device."
              : voice.state === "error"
                ? voice.message
                : run && !run.live && mode !== "interview" && mode !== "note"
          ? "Claude isn't available right now, so this is an answer I wrote myself."
          : "Answers by Claude, reading my CV and projects. It can make mistakes."}
      </p>
    </div>
  );
}
