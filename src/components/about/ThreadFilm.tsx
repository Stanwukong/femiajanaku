"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

const SRC = "/hyperframes/thread/index.html";
const RUNTIME = "/hyperframes/thread/vendor/hyperframe.runtime.iife.js";
/** Each chapter of the text owns this many seconds of the film. */
const ACT = 4;

/** The bits of <hyperframes-player> this component uses. */
type Player = HTMLElement & {
  seek(time: number): void;
  play(): void;
  readonly duration: number;
  readonly iframeElement?: HTMLIFrameElement | null;
};

/**
 * "The thread", a HyperFrames composition (public/hyperframes/thread), played
 * in the HyperFrames player. On wide screens it sits beside the chapters and
 * scroll scrubs it: each `[data-chapter]` in `chaptersRef` drives one act.
 * On narrow screens it plays through once when it comes into view. Under
 * reduced motion it shows the last frame and stays there.
 *
 * Decorative: the chapters carry the story, so the film is inert and hidden
 * from assistive tech. The player and its runtime load only as the section
 * gets close.
 */
export function ThreadFilm({
  chaptersRef,
  className,
}: {
  chaptersRef: React.RefObject<HTMLElement | null>;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<Player | null>(null);
  const [ready, setReady] = useState(false);
  const { resolvedTheme } = useTheme();
  const themeRef = useRef(resolvedTheme);
  themeRef.current = resolvedTheme;

  // Load the player when the section is near, then hook the film to scroll.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        try {
          await import("@hyperframes/player");
        } catch {
          return; // No film; the chapters stand on their own.
        }
        if (cancelled) return;

        const player = document.createElement("hyperframes-player") as Player;
        const theme = themeRef.current === "dark" ? "dark" : "light";
        player.setAttribute("src", `${SRC}?theme=${theme}`);
        player.setAttribute("runtime-src", RUNTIME);
        player.setAttribute("width", "1000");
        player.setAttribute("height", "1000");
        player.setAttribute("muted", "");
        player.setAttribute("disable-click-to-play", "");
        player.setAttribute("disable-fullscreen", "");
        player.setAttribute("low-power-idle", "");
        player.style.cssText = "display:block;width:100%;height:100%;background:transparent;";
        host.appendChild(player);
        playerRef.current = player;

        player.addEventListener(
          "ready",
          () => {
            if (cancelled) return;
            cleanup = drive(player, host, chaptersRef.current);
            // Give the first frame a beat to paint before fading in.
            requestAnimationFrame(() => setReady(true));
          },
          { once: true }
        );
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(host);

    return () => {
      cancelled = true;
      io.disconnect();
      cleanup?.();
      playerRef.current?.remove();
      playerRef.current = null;
    };
  }, [chaptersRef]);

  // Follow the site theme without reloading the film.
  useEffect(() => {
    const doc = playerRef.current?.iframeElement?.contentDocument;
    if (doc && resolvedTheme) doc.documentElement.dataset.theme = resolvedTheme === "dark" ? "dark" : "light";
  }, [resolvedTheme, ready]);

  return (
    <div
      ref={hostRef}
      inert
      aria-hidden="true"
      className={cn(
        "aspect-square w-full transition-opacity duration-700",
        ready ? "opacity-100" : "opacity-0",
        className
      )}
    />
  );
}

/** Wire the film to the page. Returns a cleanup. */
function drive(player: Player, host: HTMLElement, chapters: HTMLElement | null) {
  const end = Math.max(0, (player.duration || 16) - 0.001);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !chapters) {
    player.seek(end);
    return undefined;
  }

  const mm = gsap.matchMedia();

  // Wide: scroll scrubs the film, one act per chapter, eased so it glides.
  mm.add("(min-width: 1024px)", () => {
    const head = { t: 0 };
    const to = gsap.quickTo(head, "t", {
      duration: 0.6,
      ease: "power3.out",
      onUpdate: () => player.seek(head.t),
    });
    const els = Array.from(chapters.querySelectorAll<HTMLElement>("[data-chapter]"));
    const triggers = els.map((el, i) =>
      ScrollTrigger.create({
        trigger: el,
        start: "top 72%",
        end: "bottom 42%",
        onUpdate: (self) => to(Math.min(end, i * ACT + self.progress * ACT)),
        onLeave: () => to(Math.min(end, (i + 1) * ACT)),
        onLeaveBack: () => to(i * ACT),
      })
    );
    ScrollTrigger.refresh();
    // Arriving mid-section (a reload, a nav link): start where the reader is.
    let at = 0;
    triggers.forEach((t, i) => {
      if (t.progress > 0) at = i * ACT + t.progress * ACT;
    });
    head.t = Math.min(end, at);
    player.seek(head.t);
    return () => triggers.forEach((t) => t.kill());
  });

  // Narrow: no room to sit beside the text, so it plays through once in view.
  mm.add("(max-width: 1023px)", () => {
    player.seek(0);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        player.play();
      },
      { threshold: 0.6 }
    );
    io.observe(host);
    return () => io.disconnect();
  });

  return () => mm.revert();
}
