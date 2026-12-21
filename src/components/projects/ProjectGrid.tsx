"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { PROJECTS } from "@/data/projects";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";

/**
 * Projects as a horizontal carousel. It's a native scroll-snap strip, so
 * touch, trackpads, Shift+wheel and tabbing into a card all just work; the
 * arrow buttons and the arrow keys (when the strip has focus) step one card
 * at a time. A counter and a thin bar show where you are.
 */
export function ProjectGrid() {
  const sectionRef = useScrollReveal<HTMLElement>({ selector: ".project-card" });
  const stripRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [edges, setEdges] = useState({ start: true, end: false });
  const total = PROJECTS.length;

  const update = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const cards = Array.from(strip.children) as HTMLElement[];
    const left = strip.scrollLeft;
    let nearest = 0;
    cards.forEach((c, i) => {
      if (Math.abs(c.offsetLeft - strip.offsetLeft - left) < Math.abs(cards[nearest].offsetLeft - strip.offsetLeft - left)) nearest = i;
    });
    const end = left + strip.clientWidth >= strip.scrollWidth - 4;
    setIndex(end ? total - 1 : nearest);
    setEdges({ start: left <= 4, end });
  }, [total]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    update();
    strip.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      strip.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const step = (dir: 1 | -1) => {
    const strip = stripRef.current;
    if (!strip) return;
    const card = strip.children[0] as HTMLElement | undefined;
    const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
    const width = (card?.offsetWidth ?? strip.clientWidth) + gap;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollBy({ left: dir * width, behavior: reduced ? "auto" : "smooth" });
  };

  const arrow =
    "grid h-10 w-10 place-items-center rounded-full border border-border bg-background/80 transition-[color,border-color,opacity,transform] duration-150 hover:border-foreground/30 active:scale-[0.94] disabled:pointer-events-none disabled:opacity-35 focus-ring";

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)]">
      <Container size="lg">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">All work</p>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <h2 className="text-h1">
            Projects & <span className="text-accent">experiments.</span>
          </h2>
          <div className="flex items-center gap-4">
            <span className="font-mono text-xs tabular-nums text-muted-foreground" aria-live="polite">
              <span className="text-foreground">{String(index + 1).padStart(2, "0")}</span> / {String(total).padStart(2, "0")}
            </span>
            <div className="flex gap-2">
              <button type="button" className={arrow} onClick={() => step(-1)} disabled={edges.start} aria-label="Previous project">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" className={arrow} onClick={() => step(1)} disabled={edges.end} aria-label="Next project">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={stripRef}
          data-carousel=""
          role="region"
          aria-roledescription="carousel"
          aria-label="Projects"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
          }}
          className={cn(
            // Padding keeps focus rings and hover shadows from being clipped.
            "-mx-2 flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-px-2 px-2 pb-6 pt-2 focus-ring",
            "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          )}
        >
          {PROJECTS.map((project, i) => (
            <div
              key={project.id}
              className="flex w-[86%] shrink-0 snap-start [&>article]:w-full sm:w-[70%] lg:w-[calc(50%-12px)]"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${total}: ${project.name}`}
            >
              <ProjectCard project={project} />
            </div>
          ))}
        </div>

        {/* Where you are in the strip. */}
        <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
          <div
            className="h-full origin-left rounded-full bg-accent transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ transform: `scaleX(${(index + 1) / total})` }}
          />
        </div>
      </Container>
    </section>
  );
}
