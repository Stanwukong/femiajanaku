"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, CornerDownLeft, History, Loader2, RotateCw, X } from "lucide-react";
import {
  FALLBACK,
  PRESETS,
  presetAnswer,
  routeQuestion,
  type Answer,
  type PresetId,
} from "@/lib/ask/answers";
import { checkRoleFit, YEARS_OF_EXPERIENCE, type FitMatch } from "@/lib/ask/roleFit";
import { ago, clearHistory, findAnswer, keyFor, readHistory, saveAnswer, type SavedAnswer } from "@/lib/ask/history";
import { cn } from "@/lib/utils";

interface AskPanelProps {
  id: string;
  onClose: () => void;
  /** The tile that opened the panel: clicks on it are not "outside". */
  anchorRef: React.RefObject<HTMLElement | null>;
}

interface Run {
  question: string;
  steps: { name: string; done: boolean }[];
  typed: string[];
  answer: Answer;
  matches?: FitMatch[];
  finished: boolean;
  /** Answered by the model (true) or from the scripted answers (false). */
  live: boolean;
  /** Set when this answer came from the visitor's saved history. */
  savedAt?: number;
  /** What to send to ask again, bypassing the saved answer. */
  retry?: () => void;
}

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

/**
 * The panel behind the hero's terminal tile: pick a question or type one, and
 * the answer streams in with the agent's steps shown above it. "Is he a fit
 * for my role?" switches to a job description box and runs the role fit check.
 */
export default function AskPanel({ id, onClose, anchorRef }: AskPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const jdRef = useRef<HTMLTextAreaElement>(null);
  const runId = useRef(0);
  const [run, setRun] = useState<Run | null>(null);
  const [mode, setMode] = useState<"ask" | "fit">("ask");
  const [question, setQuestion] = useState("");
  const [jd, setJd] = useState("");
  const [view, setView] = useState<"ask" | "history">("ask");
  const [history, setHistory] = useState<SavedAnswer[]>([]);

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

  // Stop any stream in flight when the panel closes.
  useEffect(() => () => void runId.current++, []);

  const stream = useCallback(
    async (q: string, answer: Answer, matches?: FitMatch[]) => {
      const my = ++runId.current;
      const alive = () => runId.current === my;
      const base: Run = {
        question: q,
        steps: answer.steps.map((name) => ({ name, done: false })),
        typed: [],
        answer,
        matches,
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
   * Ask the model (POST /api/ask) and stream its answer in. If the route isn't
   * available (no key, over the limit, offline), fall back to the scripted
   * answer so the panel always says something useful.
   */
  const live = useCallback(
    async (
      q: string,
      payload: { mode: "ask" | "fit"; question?: string; jd?: string },
      fallback: Answer,
      steps: string[],
      matches?: FitMatch[],
      force = false,
    ): Promise<void> => {
      const my = ++runId.current;
      const alive = () => runId.current === my;
      const mode = payload.mode;
      const input = (mode === "fit" ? payload.jd : payload.question) ?? q;
      const key = keyFor(mode, input);
      const retry = () => void live(q, payload, fallback, steps, matches, true);

      // Asked before in this browser: show the saved answer, no new request.
      const saved = force ? undefined : findAnswer(key);
      if (saved) {
        setRun({
          question: q,
          steps: steps.map((name) => ({ name, done: true })),
          typed: saved.paragraphs,
          answer: { steps, text: saved.paragraphs, links: saved.links },
          matches: saved.matches,
          finished: true,
          live: true,
          savedAt: saved.at,
          retry,
        });
        return;
      }

      setRun({
        question: q,
        steps: steps.map((name) => ({ name, done: false })),
        typed: [],
        answer: { steps, text: [], links: fallback.links },
        matches,
        finished: false,
        live: true,
      });

      let res: Response | undefined;
      try {
        res = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        // offline: fall through to the scripted answer
      }
      if (!alive()) return;
      if (!res?.ok || !res.body) {
        stream(q, fallback, matches);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      let first = true;
      for (;;) {
        const { done, value } = await reader.read();
        if (!alive()) {
          reader.cancel().catch(() => {});
          return;
        }
        if (done) break;
        text += decoder.decode(value, { stream: true });
        const paragraphs = text.trim().split(/\n{2,}/);
        const wasFirst = first;
        first = false;
        setRun((r) =>
          r && {
            ...r,
            steps: wasFirst ? r.steps.map((s) => ({ ...s, done: true })) : r.steps,
            typed: paragraphs,
          },
        );
      }
      if (!text.trim()) {
        stream(q, fallback, matches);
        return;
      }
      setRun((r) => r && { ...r, steps: r.steps.map((s) => ({ ...s, done: true })), finished: true, retry });
      setHistory(
        saveAnswer({
          key,
          mode,
          question: q,
          paragraphs: text.trim().split(/\n{2,}/),
          matches,
          links: fallback.links,
          jdPreview: mode === "fit" ? input.slice(0, 90) : undefined,
          at: Date.now(),
        }),
      );
    },
    [stream],
  );

  const showSaved = (a: SavedAnswer) => {
    runId.current++;
    setView("ask");
    setMode("ask");
    setRun({
      question: a.question,
      steps: [],
      typed: a.paragraphs,
      answer: { steps: [], text: a.paragraphs, links: a.links },
      matches: a.matches,
      finished: true,
      live: true,
      savedAt: a.at,
    });
  };

  const ask = (pid: PresetId, label: string) => {
    if (pid === "fit") {
      runId.current++;
      setRun(null);
      setMode("fit");
      return;
    }
    setMode("ask");
    live(label, { mode: "ask", question: label }, presetAnswer(pid), ["read_cv"]);
  };

  const onAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setQuestion("");
    const pid = routeQuestion(q);
    if (pid === "fit") return ask("fit", q);
    live(q, { mode: "ask", question: q.slice(0, 500) }, pid ? presetAnswer(pid) : FALLBACK, ["read_cv"]);
  };

  const onFit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jd.trim()) return;
    const { answer, matches } = fitAnswer(jd);
    live(
      "Is he a fit for this role?",
      { mode: "fit", jd: jd.slice(0, 8000) },
      answer,
      ["read_jd", "read_cv", "compare"],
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
          <span className="text-amber-400">~/femi</span> {view === "history" ? "history" : "ask"}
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

      <div className="max-h-[min(28rem,60vh)] overflow-y-auto px-4 py-4">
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
        </ul>

        {mode === "fit" && (
          <form onSubmit={onFit} className="mt-4 space-y-2">
            <label htmlFor={`${id}-jd`} className="block text-xs text-neutral-400">
              Paste the job description. It&apos;s sent to Claude to compare with my CV, and it isn&apos;t stored.
            </label>
            <textarea
              ref={jdRef}
              id={`${id}-jd`}
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              rows={5}
              placeholder="We're hiring a fullstack engineer with React, Node.js and..."
              className="w-full resize-none rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/60 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-amber-400 px-4 py-1.5 text-xs font-medium text-neutral-950 transition-transform duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              Check the fit
            </button>
          </form>
        )}

        {run && (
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
            <div className="space-y-2 leading-relaxed text-neutral-100">
              {run.typed.map((t, i) => (
                <p key={i}>{run.live ? <Linkified text={t} onNavigate={onClose} /> : t}</p>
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

            {run.finished && run.matches && run.matches.length > 0 && (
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
          </div>
        )}
        </>
        )}
      </div>

      <form onSubmit={onAsk} className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5">
        <label htmlFor={`${id}-q`} className="sr-only">
          Ask your own question
        </label>
        <span className="font-mono text-xs text-amber-400" aria-hidden="true">
          &gt;
        </span>
        <input
          id={`${id}-q`}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask your own question"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-1 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Ask"
          className="rounded-md p-1 text-neutral-400 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <CornerDownLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
      <p className="px-4 pb-3 text-[11px] text-neutral-400">
        {run && !run.live
          ? "Claude isn't available right now, so this is an answer I wrote myself."
          : "Answers by Claude, reading my CV and projects. It can make mistakes."}
      </p>
    </div>
  );
}
