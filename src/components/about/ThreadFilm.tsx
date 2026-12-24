"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const SRC = "/hyperframes/thread/index.html";
/** How far to scroll, in viewport heights, between the canvas locking in place and the line starting. */
const DELAY = 0.2;

/** The composition registers its paused GSAP timeline here. */
type FilmWindow = Window & {
  __timelines?: Record<string, gsap.core.Timeline | undefined>;
};

/**
 * "The thread", a HyperFrames composition (public/hyperframes/thread) whose
 * playhead is the scroll position: down draws it, up undoes it, stopping
 * stops it. A tall track holds a screen-high sticky stage, so the canvas stays
 * centred on screen until the drawing is finished, then scrolls on. Under
 * reduced motion there's no track to scroll through, only the last frame.
 *
 * The page seeks the composition's timeline directly, so there's no player to
 * download. The composition follows the site theme by itself. Decorative, so
 * it's inert and hidden from assistive tech.
 */
export function ThreadFilm() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const [timeline, setTimeline] = useState<gsap.core.Timeline | null>(null);

  // Fetch the film a couple of screens early, so it's there on arrival.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setNear(true);
      },
      { rootMargin: "2000px 0px" }
    );
    io.observe(track);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!timeline || !trackRef.current) return;
    return scrub(timeline, trackRef.current);
  }, [timeline]);

  // No film: don't leave a long empty stretch behind.
  if (failed) return null;

  return (
    <div
      ref={trackRef}
      data-film-track
      inert
      aria-hidden="true"
      className="pointer-events-none h-[340vh] motion-reduce:h-auto"
    >
      <div className="sticky top-0 flex h-svh items-center justify-center motion-reduce:static motion-reduce:h-auto motion-reduce:py-12">
        <div
          className={cn(
            "aspect-square w-[min(100%,76svh)] transition-opacity duration-300",
            timeline ? "opacity-100" : "opacity-0"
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
                if (!tl) return setFailed(true);
                // One full pass records every tween's start value before scrolling begins.
                tl.progress(1).progress(0);
                setTimeline(tl);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Tie the playhead to the scroll position. Returns a cleanup. */
function scrub(tl: gsap.core.Timeline, track: HTMLElement) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Measured live, so content changing height above never leaves it out of step.
  const update = () => {
    let progress = 1;
    if (!reduced.matches) {
      const box = track.getBoundingClientRect();
      const stage = (track.firstElementChild as HTMLElement).offsetHeight;
      const delay = stage * DELAY;
      progress = (-box.top - delay) / (box.height - stage - delay);
      progress = Math.min(1, Math.max(0, progress));
    }
    if (progress !== tl.progress()) tl.progress(progress);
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
