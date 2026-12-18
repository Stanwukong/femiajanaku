"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { ChipPreview } from "@/components/about/ChipPreview";
import { Signature } from "@/components/about/Signature";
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

export function Bio() {
  const sectionRef = useScrollReveal<HTMLElement>({ y: 8, stagger: 0.04 });

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)]" data-animate="entrance">
      <Container size="lg">
        <div className="max-w-[62ch]">
          {/* TODO(femi): heading and subheading wording. */}
          <h2 className="text-h2 tracking-tight" data-reveal>
            The longer version
          </h2>
          <p className="mt-1 text-muted-foreground" data-reveal>
            How I got here, and what I&apos;m working on.
          </p>

          {/* TODO(femi): review these paragraphs. */}
          <div className="mt-8 space-y-5 leading-relaxed text-muted-foreground">
            <p data-reveal>
              I&apos;m a fullstack and AI engineer based in Lagos. I build fast web
              apps and the systems behind them, and lately a lot of that work
              involves LLMs and agents.
            </p>
            <p data-reveal>
              I&apos;m self-taught. Over four years I&apos;ve shipped products for
              teams in Lagos, Manchester and Amsterdam, from fintech to events to
              client dashboards.
            </p>
            <p data-reveal>
              Right now I&apos;m at <ChipPreview {...CHIPS.bles} /> building client
              products, running <ChipPreview {...CHIPS.apperio} />, and studying at{" "}
              <ChipPreview {...CHIPS.miva} />.
            </p>
            <p data-reveal>
              Outside work I build football prediction models, and I read a lot,
              mostly about how good products and good teams get made.
            </p>
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-6" data-reveal>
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
      </Container>
    </section>
  );
}
