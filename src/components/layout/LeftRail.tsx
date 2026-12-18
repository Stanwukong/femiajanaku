"use client";

import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Clock, Github, Instagram, Keyboard, Linkedin, Twitter } from "lucide-react";
import { FemiLogo } from "@/components/ui/FemiLogo";
import { SectionLink } from "@/components/layout/SectionLink";
import { OPEN_SHORTCUTS_EVENT } from "@/components/layout/ShortcutsHint";
import { NAV_ITEMS, SOCIAL_LINKS } from "@/data/navigation";
import { SITE } from "@/data/site";
import { useActiveSection } from "@/hooks/useActiveSection";
import { useLagosTime } from "@/hooks/useLagosTime";
import { cn } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  github: Github,
  twitter: Twitter,
  instagram: Instagram,
  linkedin: Linkedin,
};

/**
 * Desktop navigation (1024px and up): a sticky rail down the left edge with the
 * logo, section links that track the scroll position, and a quiet footer of
 * contact links and the time in Lagos. Below 1024px the top nav takes over.
 */
export function LeftRail() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  // "home" is observed so nothing is marked active while the hero is in view.
  const ids = useMemo(() => ["home", ...NAV_ITEMS.map((i) => i.sectionId)], []);
  const active = useActiveSection(ids);
  const time = useLagosTime();

  return (
    <aside
      aria-label="Site"
      className="fixed inset-y-0 left-0 z-40 hidden w-[var(--rail-w)] flex-col justify-between px-8 py-7 lg:flex"
    >
      <SectionLink sectionId="home" href="/" aria-label="Home" className="w-fit focus-ring">
        <FemiLogo size="sm" className="text-foreground" />
      </SectionLink>

      <nav aria-label="Sections">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = isHome && active === item.sectionId;
            return (
              <li key={item.sectionId}>
                <SectionLink
                  sectionId={item.sectionId}
                  href={item.path}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 py-1.5 text-sm transition-colors duration-200 focus-ring",
                    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {/* The line grows (scaleX) when its section is in view. */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-px w-8 origin-left bg-current transition-transform duration-300 ease-out motion-reduce:transition-none",
                      isActive ? "scale-x-100" : "scale-x-[0.4] group-hover:scale-x-75"
                    )}
                  />
                  {item.label}
                </SectionLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="space-y-4">
        <a
          href={`mailto:${SITE.email}`}
          data-tooltip={SITE.email}
          className="inline-block -rotate-2 font-hand text-xl text-foreground transition-colors duration-200 hover:text-accent focus-ring"
        >
          email me
        </a>

        <ul className="flex items-center gap-1" aria-label="Social links">
          {SOCIAL_LINKS.map((s) => {
            const Icon = ICONS[s.iconName];
            return (
              <li key={s.name}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${s.name} (opens in a new tab)`}
                  data-tooltip={s.name}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-ring"
                >
                  <Icon className="h-4 w-4" />
                </a>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_SHORTCUTS_EVENT))}
              aria-label="Show keyboard shortcuts"
              data-tooltip="Shortcuts (?)"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-ring"
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        </ul>

        <p className="flex min-h-[1.25rem] items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {time ? (
            <span>
              <span className="tabular-nums">{time.label}</span> in Lagos
            </span>
          ) : (
            <span className="sr-only">Lagos time</span>
          )}
        </p>
      </div>
    </aside>
  );
}
