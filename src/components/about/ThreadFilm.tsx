"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const SRC = "/hyperframes/thread/index.html";
/** Each chapter of the text owns this many seconds of the film. */
const ACT = 4;

/** The composition registers its paused GSAP timeline here. */
type FilmWindow = Window & {
  __timelines?: Record<string, gsap.core.Timeline | undefined>;
};

/**
 * "The thread", a HyperFrames composition (public/hyperframes/thread) whose
 * playhead is the scroll position: down draws it, up undoes it, stopping
 * stops it. On wide screens it sits beside the chapters and each
 * `[data-chapter]` in `chaptersRef` owns one act. On narrow screens it runs
 * start to finish as it crosses the viewport. Under reduced motion it shows
 * the last frame and stays there.
 *
 * The page seeks the composition's timeline directly, so there's no player to
 * download. The composition follows the site theme by itself.
 *
 * Decorative: the chapters carry the story, so the film is inert and hidden
 * from assistive tech. Its nearest `[data-film-track]` ancestor marks where
 * it sits in the flow, since the film itself may be stuck to the viewport.
 */
export function ThreadFilm({
  chaptersRef,
  className,
}: {
  chaptersRef: React.RefObject<HTMLElement | null>;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [timeline, setTimeline] = useState<gsap.core.Timeline | null>(null);

  // Fetch the film a couple of screens early, so it's there on arrival.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setNear(true);
      },
      { rootMargin: "2000px 0px" }
    );
    io.observe(host);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const track = hostRef.current?.closest<HTMLElement>("[data-film-track]");
    const chapters = chaptersRef.current;
    if (!timeline || !track || !chapters) return;
    return scrub(timeline, track, chapters);
  }, [timeline, chaptersRef]);

  return (
    <div
      ref={hostRef}
      inert
      aria-hidden="true"
      className={cn(
        "pointer-events-none aspect-square w-full transition-opacity duration-300",
        timeline ? "opacity-100" : "opacity-0",
        className
      )}
    >
      {near && (
        <iframe
          src={SRC}
          title="The thread"
          tabIndex={-1}
          className="block h-full w-full border-0 bg-transparent"
          onLoad={(e) => {
            const win = e.currentTarget.contentWindow as FilmWindow | null;
            const tl = win?.__timelines?.thread;
            if (!tl) return; // No film; the chapters stand on their own.
            // One full pass records every tween's start value before scrolling begins.
            tl.progress(1).progress(0);
            setTimeline(tl);
          }}
        />
      )}
    </div>
  );
}

/** Tie the playhead to the scroll position. Returns a cleanup. */
function scrub(tl: gsap.core.Timeline, track: HTMLElement, chapters: HTMLElement) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wide = window.matchMedia("(min-width: 1024px)");
  const items = Array.from(chapters.querySelectorAll<HTMLElement>("[data-chapter]"));
  const end = tl.duration();

  /** Pixels of scroll left until each cue, in order, and the film time it lands on. */
  const cues = (): { left: number; time: number }[] => {
    const vh = window.innerHeight;
    const box = track.getBoundingClientRect();
    if (!wide.matches || !items.length) {
      return [
        { left: box.top - vh * 0.9, time: 0 },
        { left: box.bottom - vh * 0.45, time: end },
      ];
    }
    return [
      // Starts as the film itself comes into view, so it's never an empty box.
      { left: box.top - vh * 0.85, time: 0 },
      ...items.slice(1).map((el, i) => ({
        left: el.getBoundingClientRect().top - vh * 0.62,
        time: (i + 1) * ACT,
      })),
      { left: items[items.length - 1].getBoundingClientRect().bottom - vh * 0.45, time: end },
    ];
  };

  // Measured live, so content changing height above never leaves it out of step.
  const playhead = () => {
    if (reduced.matches) return end;
    const list = cues();
    const next = list.findIndex((cue) => cue.left > 0);
    if (next === 0) return 0;
    if (next === -1) return end;
    const a = list[next - 1];
    const b = list[next];
    return a.time + (-a.left / (b.left - a.left)) * (b.time - a.time);
  };

  const update = () => {
    const time = playhead();
    if (time !== tl.time()) tl.time(time);
  };

  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  reduced.addEventListener("change", update);
  return () => {
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    reduced.removeEventListener("change", update);
  };
}
