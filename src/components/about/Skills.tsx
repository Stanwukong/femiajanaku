"use client";

import { useMemo, useState } from "react";
import { Link } from "next-view-transitions";
import { ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SKILLS, SKILL_CATEGORIES } from "@/data/skills";
import { SKILL_GROUPS, buildToolEvidence, type SkillGroup, type ToolEvidence } from "@/lib/skill-evidence";
import { cn } from "@/lib/utils";
import { useScrollReveal } from "@/hooks/useScrollReveal";

type Filter = SkillGroup | "All";

/** One dot per role (amber) and per project (dark), padded to a common width so rows compare like bars. */
function Dots({ tool, slots }: { tool: ToolEvidence; slots: number }) {
  const filled = tool.roles.length + tool.projects.length;
  return (
    <span className="flex flex-wrap gap-1" aria-hidden="true">
      {Array.from({ length: slots }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-2.5 w-2.5 rounded-full",
            i < tool.roles.length
              ? "bg-accent"
              : i < filled
                ? "bg-foreground/70"
                : "border border-border",
          )}
        />
      ))}
    </span>
  );
}

function plural(n: number, one: string) {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}

function ToolRow({ tool, slots, open, onToggle }: { tool: ToolEvidence; slots: number; open: boolean; onToggle: () => void }) {
  const id = `tool-${tool.name.replace(/\W+/g, "-").toLowerCase()}`;
  const summary = [
    tool.roles.length ? plural(tool.roles.length, "role") : null,
    tool.projects.length ? plural(tool.projects.length, "project") : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <li className="tool-row break-inside-avoid border-t border-border">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 text-left focus-ring sm:grid-cols-[minmax(8rem,1fr)_minmax(0,1.2fr)_auto]"
      >
        <span className="truncate font-medium transition-colors duration-150 group-hover:text-accent">{tool.name}</span>
        <span className="order-3 col-span-2 sm:order-none sm:col-span-1">
          <Dots tool={tool} slots={slots} />
        </span>
        <span className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          {tool.roles.length > 0 && <span>{plural(tool.roles.length, "role")}</span>}
          {tool.roles.length > 0 && tool.projects.length > 0 && <span aria-hidden="true">·</span>}
          {tool.projects.length > 0 && <span>{plural(tool.projects.length, "project")}</span>}
          <ChevronDown
            className={cn("h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")}
            aria-hidden="true"
          />
        </span>
      </button>
      <div id={id} hidden={!open} className="pb-4">
        <p className="mb-2 text-xs text-muted-foreground">Used in {summary}:</p>
        <ul className="flex flex-wrap gap-1.5">
          {[...tool.roles, ...tool.projects].map((e) => {
            const chip = cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors duration-150",
              e.kind === "role" ? "border-accent/40 bg-accent/10" : "border-border bg-background",
            );
            const inner = (
              <>
                <span className={cn("h-1.5 w-1.5 rounded-full", e.kind === "role" ? "bg-accent" : "bg-foreground/70")} aria-hidden="true" />
                {e.label}
                <span className="text-muted-foreground">{e.year}</span>
                <span className="sr-only">{e.kind === "role" ? " (role)" : " (project)"}</span>
              </>
            );
            if (!e.href) return <li key={e.kind + e.label} className={chip}>{inner}</li>;
            const external = e.href.startsWith("http");
            return (
              <li key={e.kind + e.label}>
                {external ? (
                  <a href={e.href} target="_blank" rel="noopener noreferrer" className={cn(chip, "hover:border-foreground/30 focus-ring")}>
                    {inner}
                  </a>
                ) : (
                  <Link href={e.href} className={cn(chip, "hover:border-foreground/30 focus-ring")}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}

/**
 * Skills as evidence instead of a tag cloud. Each core tool shows a dot for
 * every paid role (amber) and shipped project (dark) that used it, so the rows
 * read like a bar chart, and opening one lists exactly where. The long tail of
 * everything else stays readable as plain text underneath.
 */
export function Skills() {
  const sectionRef = useScrollReveal<HTMLElement>({ selector: ".tool-row" });
  const tools = useMemo(buildToolEvidence, []);
  const [filter, setFilter] = useState<Filter>("All");
  const [openName, setOpenName] = useState<string | null>(null);

  const shown = filter === "All" ? tools : tools.filter((t) => t.group === filter);
  const slots = Math.max(...tools.map((t) => t.roles.length + t.projects.length));
  const top = tools[0];

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)] bg-muted/30">
      <Container size="lg">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">Skills & tools</p>
        <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-h2 mb-3">
              The stack, <span className="text-accent">with receipts.</span>
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
              Every dot is a paid role or a shipped project that used the tool. Open a row to see
              where. {top && <>The most used is {top.name}, in {plural(top.roles.length, "role")} and {plural(top.projects.length, "project")}.</>}
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tools">
              {(["All", ...SKILL_GROUPS] as Filter[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={filter === g}
                  onClick={() => setFilter(g)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm transition-colors duration-150 focus-ring",
                    filter === g
                      ? "border-transparent bg-foreground text-background"
                      : "border-border bg-background hover:border-foreground/25",
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
            <p className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden="true">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent" />Paid role</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-foreground/70" />Project</span>
            </p>
          </div>
        </div>

        <ul className="gap-x-12 border-b border-border lg:columns-2">
          {shown.map((tool) => (
            <ToolRow
              key={tool.name}
              tool={tool}
              slots={slots}
              open={openName === tool.name}
              onToggle={() => setOpenName((n) => (n === tool.name ? null : tool.name))}
            />
          ))}
        </ul>

        {/* The full list, in plain text, so nothing needs a click to be read. */}
        <div className="mt-12">
          <h3 className="mb-4 text-sm font-medium text-muted-foreground">Everything else I work with</h3>
          <dl className="grid gap-x-10 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {SKILL_CATEGORIES.map((c) => (
              <div key={c.key}>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">{c.label}</dt>
                <dd className="mt-1 leading-relaxed">
                  {SKILLS.filter((s) => s.category === c.key).map((s) => s.name).join(", ")}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Container>
    </section>
  );
}
