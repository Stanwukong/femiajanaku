"use client";

import { Container } from "@/components/ui/Container";
import { SKILLS, SKILL_CATEGORIES } from "@/data/skills";
import { cn } from "@/lib/utils";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export function Skills() {
  const sectionRef = useScrollReveal<HTMLElement>({ selector: ".skill-group" });

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)] bg-muted/30">
      <Container size="lg">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">
          Skills & tools
        </p>
        <h2 className="text-h2 mb-12">
          Technologies I <span className="text-accent">work with.</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {SKILL_CATEGORIES.map((category) => {
            const categorySkills = SKILLS.filter(
              (s) => s.category === category.key
            );
            return (
              <div key={category.key} className="skill-group">
                <h3 className="text-sm font-medium mb-3 text-muted-foreground uppercase tracking-wide">
                  {category.label}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {categorySkills.map((skill) => (
                    <span
                      key={skill.name}
                      className={cn(
                        "px-3 py-1.5 text-sm rounded-full border border-border",
                        "hover:border-accent hover:text-accent transition-colors duration-200",
                        "bg-background"
                      )}
                    >
                      {skill.name}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
