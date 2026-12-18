"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { TIMELINE } from "@/data/experience";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";
import type { TimelineEntry } from "@/types";

const RESUME_HREF = "/Femi_Ajanaku_CV.pdf";

function ResumeButton({ className }: { className?: string }) {
  return (
    <a
      href={RESUME_HREF}
      download
      data-press=""
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-medium transition-colors duration-200 hover:bg-muted focus-ring",
        className,
      )}
    >
      Download Resume
    </a>
  );
}

/** One role. The title carries a link whose hit area covers the whole row. */
function Row({ entry }: { entry: TimelineEntry }) {
  const external = entry.href?.startsWith("http");
  const title = (
    <>
      {entry.title}
      <span className="text-muted-foreground">
        {" "}
        &middot; <span className="text-accent">{entry.company}</span>
      </span>
      {entry.href && (
        <ArrowUpRight
          aria-hidden="true"
          className="ml-1 inline-block h-4 w-4 translate-y-px transition-transform duration-200 ease-out group-hover/row:-translate-y-0.5 group-hover/row:translate-x-0.5 motion-reduce:transition-none"
        />
      )}
    </>
  );

  return (
    <li
      data-reveal
      className="group/row relative grid gap-1 rounded-xl p-4 transition-[opacity,background-color,box-shadow] duration-200 ease-out md:grid-cols-[9.5rem_1fr] md:gap-6 md:p-5 lg:hover:bg-card lg:hover:shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] lg:focus-within:bg-card lg:group-hover/list:opacity-50 lg:hover:!opacity-100 lg:group-focus-within/list:opacity-50 lg:focus-within:!opacity-100 dark:lg:hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]"
    >
      <p className="pt-0.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <span className="tabular-nums">
          {entry.startDate} to {entry.endDate}
        </span>
        {entry.isActive && (
          <span className="ml-2 inline-flex items-center gap-1 normal-case tracking-normal text-accent md:ml-0 md:mt-1 md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Now
          </span>
        )}
      </p>

      <div>
        <h3 className="font-display font-semibold leading-snug">
          {entry.href ? (
            external ? (
              <a
                href={entry.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm focus-ring after:absolute after:inset-0 after:rounded-xl"
                data-tooltip={`Visit ${entry.company}`}
              >
                {title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <Link
                href={entry.href}
                className="rounded-sm focus-ring after:absolute after:inset-0 after:rounded-xl"
                data-tooltip="Open case study"
              >
                {title}
              </Link>
            )
          ) : (
            title
          )}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{entry.location}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{entry.description}</p>
        {entry.technologies && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tech used">
            {entry.technologies.map((tech) => (
              <li
                key={tech}
                className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent"
              >
                {tech}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/**
 * Experience as a list of rows. On desktop, hovering or focusing a row lifts
 * it onto a soft card and dims the others, so the eye stays on one role.
 * Everything is readable without interacting.
 */
export function Timeline() {
  const sectionRef = useScrollReveal<HTMLElement>();

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)]">
      <Container size="lg">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <p className="mb-4 text-xs uppercase tracking-widest text-muted-foreground">Experience</p>
            <h2 className="text-h2">
              Where I&apos;ve <span className="text-accent">worked.</span>
            </h2>
          </div>
          <ResumeButton className="hidden md:inline-flex" />
        </div>

        <ol className="group/list -mx-4 md:-mx-5">
          {TIMELINE.map((entry) => (
            <Row key={entry.id} entry={entry} />
          ))}
        </ol>

        <div className="mt-8 text-center md:hidden">
          <ResumeButton />
        </div>
        {/* TODO(femi): make sure public/Femi_Ajanaku_CV.pdf is your latest CV. */}
      </Container>
    </section>
  );
}
