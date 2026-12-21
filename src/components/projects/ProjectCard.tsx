import { Link } from "next-view-transitions";
import { ArrowUpRight } from "lucide-react";
import { ProjectMedia } from "@/components/projects/ProjectMedia";
import { LiveReadout } from "@/components/projects/LiveReadout";
import { Pinout } from "@/components/projects/Pinout";
import { MatchChip } from "@/components/home/hero/MatchChip";
import { DATASHEETS, partNumber } from "@/data/datasheets";
import { cn } from "@/lib/utils";
import type { Project } from "@/types";

interface ProjectCardProps {
  project: Project;
}

/** What kind of thing this is, for the header's status slot when there's no live readout. */
function kindOf(project: Project) {
  if (project.caseStudy?.context.startsWith("Client")) return "Client work";
  if (project.url?.includes("github.com")) return "Source";
  if (project.url?.includes("npmjs.com")) return "Package";
  return "Shipped";
}

/**
 * Each project as a component datasheet: a part number and status strip, the
 * screenshot, a live readout where there's something real to measure, the
 * measured ratings, and the stack drawn as a chip's pinout.
 *
 * The whole card is clickable through the title link's stretched hit area;
 * the screen dots, the match chip and the outbound link sit above it as their
 * own controls.
 */
export function ProjectCard({ project }: ProjectCardProps) {
  const sheet = DATASHEETS[project.slug] ?? { ratings: [] };
  const part = partNumber(project.slug, project.year);
  const pingable = sheet.live === "ping" && project.url;

  return (
    <article
      data-island-status={`Viewing ${project.name}`}
      data-project={project.slug}
      data-project-name={project.name}
      data-tooltip="Open case study"
      className={cn(
        "project-card group relative flex flex-col rounded-xl border border-border bg-card",
        "transition-[border-color,box-shadow] duration-300 ease-out",
        "hover:border-accent/50 hover:shadow-lg hover:shadow-accent/5 focus-within:border-accent/50",
      )}
    >
      {/* Header strip, like the top of a datasheet page. */}
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <span>
          <span className="text-foreground">{part}</span>
          <span className="mx-2" aria-hidden="true">/</span>
          {project.tags[0]}
        </span>
        <span>
          {kindOf(project)} · {project.year}
        </span>
      </div>

      <ProjectMedia project={project} sizes="(max-width: 768px) 100vw, 50vw" />

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2
            className="font-display text-lg font-semibold"
            style={{ viewTransitionName: `project-title-${project.slug}` }}
          >
            <Link
              href={`/projects/${project.slug}`}
              className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-accent focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"
            >
              {project.name}
            </Link>
          </h2>
          <ArrowUpRight
            aria-hidden="true"
            className="h-4 w-4 text-muted-foreground transition-[transform,color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
          />
        </div>
        <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{project.description}</p>

        {/* Live readout: something real, measured now. */}
        {pingable && (
          <div className="mb-4 rounded-lg border border-border bg-background/60 px-3 py-2">
            <LiveReadout url={project.url!} name={project.name} />
          </div>
        )}
        {sheet.live === "match" && (
          <div className="relative z-10 mb-4">
            <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Live output, next big match
            </p>
            <MatchChip />
          </div>
        )}

        <div className="mt-auto grid gap-5 border-t border-border pt-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <h3 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Ratings</h3>
            {sheet.ratings.length > 0 ? (
              <dl className="space-y-1.5">
                {sheet.ratings.map((r) => (
                  <div key={r.label} className="flex items-baseline gap-2">
                    <dt className="sr-only">{r.label}</dt>
                    <dd className="shrink-0 font-display text-base font-semibold tabular-nums">{r.value}</dd>
                    <dd className="min-w-0 text-xs leading-snug text-muted-foreground" aria-hidden="true">
                      {r.label}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : project.caseStudy?.context.startsWith("Client") ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Client work. The numbers stay with the client; the case study covers what I built.
              </p>
            ) : (
              <dl className="space-y-1.5 text-xs">
                <div>
                  <dt className="text-muted-foreground">Role</dt>
                  <dd className="font-medium">{project.role}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Shipped</dt>
                  <dd className="font-medium tabular-nums">{project.year}</dd>
                </div>
              </dl>
            )}
          </div>
          <div>
            <h3 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Pinout</h3>
            <Pinout stack={project.stack} part={part} />
          </div>
        </div>
      </div>
    </article>
  );
}
