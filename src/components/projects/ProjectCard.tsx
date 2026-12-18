"use client";

import { useRef } from "react";
import { Link } from "next-view-transitions";
import { ArrowUpRight } from "lucide-react";
import { ProjectMedia } from "@/components/projects/ProjectMedia";
import { cn } from "@/lib/utils";
import type { Project } from "@/types";

interface ProjectCardProps {
  project: Project;
  index: number;
  /** Full-width layout with the stage beside the text on large screens. */
  featured?: boolean;
}

const MAX_TAGS = 5;

function hueFor(project: Project) {
  if (project.hue !== undefined) return project.hue;
  let h = 0;
  for (const c of project.slug) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/**
 * A project as a small stage: a glow in the project's own hue, a big outlined
 * index number, and the screenshot resting on two sheets. On hover the shot
 * straightens and lifts, the sheets fan out, the stage tilts toward the pointer
 * with a glare, and the border's gradient turns. The styles live in
 * globals.css under "Project cards".
 *
 * The whole card is clickable through the title link's stretched hit area, so
 * the screen dots inside the media stay separate buttons.
 */
export function ProjectCard({ project, index, featured = false }: ProjectCardProps) {
  const ref = useRef<HTMLElement>(null);
  const frame = useRef(0);
  const linkRef = useRef<HTMLAnchorElement>(null);

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stage = el.querySelector<HTMLElement>(".pcard-stage");
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
    const y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.dataset.tilting = "";
      el.style.setProperty("--ry", `${(x - 0.5) * 7}deg`);
      el.style.setProperty("--rx", `${(0.5 - y) * 6}deg`);
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
    });
  };

  const onPointerLeave = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    delete el.dataset.tilting;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  const extra = project.stack.length - MAX_TAGS;

  return (
    <article
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      data-featured={featured ? "" : undefined}
      data-island-status={`Viewing ${project.name}`}
      data-tooltip={project.caseStudy ? "Read the case study" : "Open project"}
      style={{ "--hue": hueFor(project) } as React.CSSProperties}
      className={cn(
        "pcard project-card group relative rounded-2xl p-2.5 transition-shadow duration-300 ease-out",
        "hover:shadow-[0_24px_60px_-30px_hsl(var(--hue)_70%_30%/0.45)]",
        featured && "md:col-span-2 lg:grid lg:grid-cols-[1.45fr_1fr] lg:items-stretch lg:gap-2",
      )}
    >
      {/* The stage sits above the title link's hit area so the screen dots stay
          clickable; any other click on it is passed on to the link. */}
      <div
        onClick={(e) => {
          if (!(e.target as Element).closest("button")) linkRef.current?.click();
        }}
        className={cn("pcard-stage relative z-[6] aspect-[16/11] cursor-pointer", featured && "lg:aspect-auto lg:min-h-[22rem]")}
      >
        <span aria-hidden="true" className="pcard-index tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span aria-hidden="true" className="pcard-sheet" data-n="2" />
        <span aria-hidden="true" className="pcard-sheet" data-n="1" />
        <div className="pcard-shot" style={{ viewTransitionName: `project-image-${project.slug}` }}>
          <ProjectMedia project={project} sizes={featured ? "(max-width: 1024px) 100vw, 60vw" : "(max-width: 768px) 100vw, 45vw"} />
        </div>
      </div>

      <div className={cn("flex flex-col px-3 pb-3 pt-5", featured && "lg:justify-center lg:px-6")}>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          <span className="tabular-nums">{project.year}</span>
          <span aria-hidden="true" className="mx-2 inline-block h-1 w-1 rounded-full bg-[hsl(var(--hue)_70%_45%)] align-middle" />
          {project.role}
        </p>

        <div className="mt-2 flex items-start justify-between gap-4">
          <h2
            className={cn("font-display font-semibold tracking-tight", featured ? "text-2xl lg:text-3xl" : "text-xl")}
            style={{ viewTransitionName: `project-title-${project.slug}` }}
          >
            <Link
              ref={linkRef}
              href={`/projects/${project.slug}`}
              className="rounded-sm outline-none after:absolute after:inset-0 after:z-[5] after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-accent focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"
            >
              {project.name}
            </Link>
          </h2>
          <span
            aria-hidden="true"
            className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border transition-[transform,background-color,border-color,color] duration-300 ease-out group-hover:rotate-45 group-hover:border-transparent group-hover:bg-foreground group-hover:text-background motion-reduce:group-hover:rotate-0"
          >
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{project.description}</p>

        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Built with">
          {project.stack.slice(0, MAX_TAGS).map((tech) => (
            <li
              key={tech}
              className="rounded-md border border-border bg-background/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
            >
              {tech}
            </li>
          ))}
          {extra > 0 && (
            <li className="rounded-md px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">+{extra} more</li>
          )}
        </ul>
      </div>
    </article>
  );
}
