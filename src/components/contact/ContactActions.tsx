"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, Check, Copy, Mail } from "lucide-react";
import { SITE } from "@/data/site";
import { cn } from "@/lib/utils";
import { islandStatus } from "@/lib/island-bus";
import { playSound } from "@/lib/sound";

const button =
  "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-ring";

/**
 * The three ways to reach me, plus a handwritten note pointing at them.
 * Copy email swaps its label to "Copied" for 1.5 seconds.
 */
export function ContactActions() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SITE.email);
    } catch {
      // Clipboard blocked (permissions, insecure context): fall back to mailto.
      window.location.href = `mailto:${SITE.email}`;
      return;
    }
    setCopied(true);
    playSound("copy");
    islandStatus({ id: "copy", text: "Email copied", icon: "check", ttl: 1800 });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="relative inline-flex flex-col items-center">
      <div className="flex flex-wrap justify-center gap-3">
        <a
          href={`mailto:${SITE.email}`}
          className={cn(button, "bg-foreground text-background hover:bg-foreground/85")}
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          Send a message
        </a>
        <a
          href={SITE.calUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(button, "border border-border bg-background hover:bg-muted")}
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
          Book a call
        </a>
        <button
          type="button"
          onClick={copy}
          className={cn(button, "border border-border bg-background hover:bg-muted")}
        >
          {copied ? (
            <Check className="h-4 w-4 text-accent" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          <span aria-live="polite">{copied ? "Copied" : "Copy email"}</span>
        </button>
      </div>

      {/* Handwritten note with an arrow up to the buttons. TODO(femi): wording. */}
      <div aria-hidden="true" className="mt-3 flex items-start gap-1 self-start pl-2 text-muted-foreground sm:pl-6">
        <svg viewBox="0 0 60 40" className="h-9 w-14" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M 54 32 C 38 34 20 28 12 8" />
          <path d="M 6 15 L 12 7 L 19 13" />
        </svg>
        <span className="mt-4 -rotate-3 font-hand text-xl">say hello, I reply fast</span>
      </div>
    </div>
  );
}
