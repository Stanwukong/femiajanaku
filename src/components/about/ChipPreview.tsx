"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChipPreviewProps {
  label: string;
  href: string;
  /** Short mark shown in the card, e.g. "A." */
  mark: string;
  description: string;
  domain: string;
}

/**
 * An inline chip that links out. On hover or keyboard focus, a small preview
 * card scales in from the chip itself (transform-origin on the chip), and it
 * closes on mouse leave, blur or Escape. Touch devices just follow the link.
 */
export function ChipPreview({ label, href, mark, description, domain }: ChipPreviewProps) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();

  const show = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // A short grace period, so moving from the chip onto the card keeps it open.
  const hide = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 80);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  return (
    <span className="relative inline-block" onMouseEnter={show} onMouseLeave={hide}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-describedby={id}
        onFocus={show}
        onBlur={() => setOpen(false)}
        className="rounded-md border border-border bg-card px-1.5 py-0.5 font-medium text-foreground transition-colors duration-150 hover:border-foreground/30 focus-ring"
      >
        {label}
      </a>
      <span
        id={id}
        role="tooltip"
        className={cn(
          // Hover-only, so touch screens skip it (and it can't widen the page there).
          "absolute bottom-full left-0 z-20 mb-2 hidden w-[min(16rem,calc(100vw-2rem))] origin-bottom-left rounded-xl border border-border bg-card p-3 text-left shadow-lg [@media(hover:hover)]:block",
          "transition-[opacity,transform] [transition-duration:180ms] ease-out motion-reduce:transition-none",
          open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        )}
      >
        <span className="mb-1.5 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-md bg-foreground font-display text-xs font-bold text-background"
          >
            {mark}
          </span>
          <span className="font-display text-sm font-semibold text-foreground">{label}</span>
        </span>
        <span className="block text-xs leading-relaxed text-muted-foreground">{description}</span>
        <span className="mt-2 inline-flex items-center gap-1 text-xs text-accent">
          {domain}
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </span>
    </span>
  );
}
