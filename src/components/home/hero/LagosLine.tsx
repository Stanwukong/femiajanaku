"use client";

import { useLagosTime } from "@/hooks/useLagosTime";

/*
 * One line that changes through the day, based on the time in Lagos.
 * TODO(femi): rewrite these in your own words. Keep each one short and true.
 */
function lineFor(hour: number): string {
  if (hour < 6) return "so I'm asleep. Probably.";
  if (hour < 9) return "so I'm probably reviewing PRs with a coffee.";
  if (hour < 13) return "so I'm deep in client work at Bles.";
  if (hour < 17) return "so I'm probably shipping something for Apperio.";
  if (hour < 20) return "so I'm probably in a Miva lecture or out for a walk.";
  if (hour < 23) return "so I'm probably reading or checking tonight's football.";
  return "so I should really be asleep.";
}

const LONGEST = [0, 6, 9, 13, 17, 20, 23]
  .map(lineFor)
  .reduce((a, b) => (b.length > a.length ? b : a));

/**
 * Rendered on the client only (the server can't know the visitor's moment),
 * with the line's height reserved so nothing shifts when it appears.
 */
export function LagosLine({ className }: { className?: string }) {
  const time = useLagosTime();

  return (
    <p className={className}>
      {/*
        Both spans share one grid cell. The invisible one holds the longest line
        we can show, so the space is reserved at any width and nothing below
        moves when the real line appears.
      */}
      <span className="grid">
        <span aria-hidden="true" className="invisible col-start-1 row-start-1">
          It&apos;s 12:00pm in Lagos, {LONGEST}
        </span>
        <span className="col-start-1 row-start-1">
          {time && (
            <span className="motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
              It&apos;s <span className="tabular-nums text-foreground">{time.label}</span> in Lagos,{" "}
              {lineFor(time.hour)}
            </span>
          )}
        </span>
      </span>
    </p>
  );
}
