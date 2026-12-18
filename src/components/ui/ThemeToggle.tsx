"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Lightbulb, LightbulbOff } from "lucide-react";
import { switchTheme } from "@/lib/theme-switch";
import { cn } from "@/lib/utils";

/**
 * Round theme button. In light mode it reads as a bulb that's on ("NEPA took
 * light" turns it off); in dark mode it's off, and pressing it brings the light
 * back. The labels stay plain for screen readers.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const base = cn(
    "relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/80 backdrop-blur-sm",
    "text-muted-foreground transition-[color,background-color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.94] focus-ring",
    className
  );

  // Same box before mount, so nothing shifts.
  if (!mounted) return <span className={base} aria-hidden="true" />;

  const isDark = resolvedTheme === "dark";

  return (
    <button
      data-theme-toggle=""
      type="button"
      onClick={(e) =>
        switchTheme(resolvedTheme, setTheme, {
          x: e.clientX || e.currentTarget.getBoundingClientRect().left + 18,
          y: e.clientY || e.currentTarget.getBoundingClientRect().top + 18,
        })
      }
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      data-tooltip={isDark ? "Up NEPA! Bring the light back" : "NEPA took light"}
      className={base}
    >
      {isDark ? (
        <LightbulbOff className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Lightbulb className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
