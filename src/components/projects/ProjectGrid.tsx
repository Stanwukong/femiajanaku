"use client";

import { Container } from "@/components/ui/Container";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { PROJECTS } from "@/data/projects";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export function ProjectGrid() {
  const sectionRef = useScrollReveal<HTMLElement>({ selector: ".project-card" });

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)]">
      <Container size="lg">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">
          All work
        </p>
        <h2 className="text-h1 mb-12">
          Projects & <span className="text-accent">experiments.</span>
        </h2>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {PROJECTS.map((project, i) => (
            <ProjectCard key={project.id} project={project} index={i} featured={i === 0} />
          ))}
        </div>
      </Container>
    </section>
  );
}
