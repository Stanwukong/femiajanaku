"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { ChipPreview } from "@/components/about/ChipPreview";
import { Signature } from "@/components/about/Signature";
import { ThreadFilm } from "@/components/about/ThreadFilm";
import { STATS } from "@/data/skills";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const CHIPS = {
  bles: {
    label: "Bles",
    href: "https://www.bles-software.com/",
    mark: "B",
    description: "A Lagos software agency. I build client products end to end, from the app to the AI behind it.",
    domain: "bles-software.com",
  },
  apperio: {
    label: "Apperio",
    href: "https://apperio.dev/",
    mark: "A.",
    description: "Error tracking I founded and run. It ties every bug to the commit that caused it.",
    domain: "apperio.dev",
  },
  miva: {
    label: "Miva",
    href: "https://mit.miva.university/",
    mark: "M",
    description: "Miva Open University, where I'm studying for my degree alongside work.",
    domain: "miva.university",
  },
};

/**
 * The story in four chapters, each paired with one act of "the thread", a
 * film that scroll plays beside them: a line that starts out sure, tangles,
 * pulls straight again and ends as the FEMI mark. The text never depends on
 * the film.
 */
const CHAPTERS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Starting out",
    // TODO(femi): check this matches how you actually started.
    body: (
      <>
        I&apos;m self-taught. I started in Lagos with no roadmap, learning by
        building whatever I could get to work.
      </>
    ),
  },
  {
    title: "Losing the thread",
    // TODO(femi): this is a placeholder. Swap in your own version of the wrong turns, or soften it.
    body: (
      <>
        Teaching yourself means a lot of wrong turns. For a while I chased every
        new framework, started more than I finished, and wasn&apos;t sure what I
        was building toward.
      </>
    ),
  },
  {
    title: "Finding it again",
    body: (
      <>
        What pulled it straight was shipping for real people. Over four years
        that&apos;s meant teams in Lagos, Israel, Manchester and Amsterdam, from fintech
        to events to client dashboards, and lately a lot of LLMs and agents.
      </>
    ),
  },
  {
    title: "Where it goes now",
    body: (
      <>
        Today I&apos;m a fullstack and AI engineer. I&apos;m at{" "}
        <ChipPreview {...CHIPS.bles} /> building client products, running{" "}
        <ChipPreview {...CHIPS.apperio} />, and studying at{" "}
        <ChipPreview {...CHIPS.miva} />. Outside work I build football prediction
        models and read a lot, mostly about how good products and good teams get
        made.
      </>
    ),
  },
];

export function Bio() {
  const sectionRef = useScrollReveal<HTMLElement>({ y: 8, stagger: 0.04 });
  const chaptersRef = useRef<HTMLOListElement>(null);

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)]" data-animate="entrance">
      <Container size="lg">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,62ch)_minmax(0,1fr)] lg:gap-16">
          {/* The film: above the text on narrow screens, pinned beside it on wide ones. */}
          <div className="lg:order-2" data-film-track>
            <div className="mx-auto max-w-[420px] lg:sticky lg:top-[14vh] lg:max-w-none">
              <ThreadFilm chaptersRef={chaptersRef} className="lg:mx-auto lg:w-[min(100%,72vh)]" />
            </div>
          </div>

          <div className="lg:order-1">
            {/* TODO(femi): heading and subheading wording. */}
            <h2 className="text-h2 tracking-tight" data-reveal>
              Lost the thread. Found it again.
            </h2>
            <p className="mt-1 text-muted-foreground" data-reveal>
              The longer version: how I got here, and what I&apos;m working on.
            </p>

            <ol ref={chaptersRef} className="mt-10 space-y-10 lg:mt-16 lg:space-y-[22vh] lg:pb-[12vh]">
              {CHAPTERS.map((chapter, i) => (
                <li key={chapter.title} data-chapter={i} data-reveal>
                  <p className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    <span className="text-accent">{String(i + 1).padStart(2, "0")}</span>
                    <span aria-hidden="true" className="h-px w-8 bg-border" />
                    {chapter.title}
                  </p>
                  <p className="mt-3 text-lg leading-relaxed text-muted-foreground lg:text-xl">
                    {chapter.body}
                  </p>
                </li>
              ))}
            </ol>

            <dl className="mt-14 grid grid-cols-3 gap-6" data-reveal>
              {STATS.map((stat) => (
                <div key={stat.label}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className="font-display text-3xl font-semibold tabular-nums">
                    <AnimatedCounter value={stat.value} suffix={stat.suffix} duration={1.2} />
                  </dd>
                  <dd aria-hidden="true" className="mt-1 text-xs text-muted-foreground">
                    {stat.label}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-10 flex items-end justify-between gap-6" data-reveal>
              {/* TODO(femi): confirm where "More about me" should go. It opens the CV for now. */}
              <Link
                href="/resume"
                className="group inline-flex items-center gap-1 text-sm font-medium text-foreground focus-ring"
              >
                More about me
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Signature className="mr-4" />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
