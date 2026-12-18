"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface ScrollRevealOptions {
  /** Elements to stagger in, selected within the returned ref. */
  selector?: string;
  /** ScrollTrigger start position. */
  start?: string;
  /** Vertical travel before settling, in px. */
  y?: number;
  /** Delay between each element. */
  stagger?: number;
}

/**
 * Shared section-entrance choreography: the same reveal Bio/Skills/Timeline use,
 * extracted so every section animates in consistently. Attach the returned ref
 * to a section and mark the children that should rise in with `data-reveal`.
 *
 * Restrained by default: an 8px rise over 400ms with a 40ms stagger, once
 * per section. Reduced-motion-safe (skips entirely, content stays visible) and scoped via gsap.context so it cleans
 * up after itself.
 */
export function useScrollReveal<T extends HTMLElement = HTMLElement>({
  selector = "[data-reveal]",
  start = "top 85%",
  y = 8,
  stagger = 0.04,
}: ScrollRevealOptions = {}) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!ref.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let ctx: gsap.Context | undefined;
    const timeout = setTimeout(() => {
      if (!ref.current) return;
      ctx = gsap.context(() => {
        const els = gsap.utils.toArray<HTMLElement>(selector);
        if (!els.length) return;

        gsap.set(els, { y, opacity: 0 });
        ScrollTrigger.create({
          trigger: ref.current,
          start,
          once: true,
          onEnter: () => {
            gsap.to(els, {
              y: 0,
              opacity: 1,
              duration: 0.4,
              stagger,
              ease: "power2.out",
              clearProps: "transform,opacity",
            });
          },
        });
        ScrollTrigger.refresh();
      }, ref);
    }, 0);

    return () => {
      clearTimeout(timeout);
      ctx?.revert();
    };
  }, [selector, start, y, stagger]);

  return ref;
}
