import { Link } from "next-view-transitions";
import { ArrowUpRight } from "lucide-react";
import { ProjectMedia } from "@/components/projects/ProjectMedia";
import { MatchChip } from "@/components/home/hero/MatchChip";
import { cn } from "@/lib/utils";
import type { Project } from "@/types";

interface ProjectCardProps {
  project: Project;
}

/**
 * The whole card is clickable through the title link's stretched hit area,
 * which keeps the screen dots inside the media as real, separate buttons.
 */
export function ProjectCard({ project }: ProjectCardProps) {
  return (
    <article
      data-island-status={`Viewing ${project.name}`}
      data-project={project.slug}
      data-project-name={project.name}
      data-tooltip="Open case study"
      className={cn(
        "project-card group relative rounded-xl border border-border bg-card",
        "transition-[border-color,box-shadow] duration-300 ease-out",
        "hover:border-accent/50 hover:shadow-lg hover:shadow-accent/5 focus-within:border-accent/50",
      )}
    >
      <ProjectMedia project={project} sizes="(max-width: 768px) 100vw, 50vw" />
      <div className="p-5">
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
        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{project.description}</p>
        {project.slug === "footballseer" && (
          // Above the card's stretched link, so the chip stays its own control.
          <div className="relative z-10 mb-4">
            <p className="mb-1.5 text-xs text-muted-foreground">Live from the model, today&apos;s pick:</p>
            <MatchChip />
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {project.stack.map((tech) => (
            <span
              key={tech}
              className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
            >
              {tech}
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}
