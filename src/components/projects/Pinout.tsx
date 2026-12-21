import { cn } from "@/lib/utils";

/**
 * The stack drawn as a chip's pinout: tools are pins down both sides of an IC
 * body, numbered the way a datasheet numbers them (down the left, then up the
 * right). The body carries the part number. Screen readers get a plain list.
 */
export function Pinout({ stack, part, className }: { stack: string[]; part: string; className?: string }) {
  const pins = stack.slice(0, 12);
  const half = Math.ceil(pins.length / 2);
  const left = pins.slice(0, half);
  // Right side numbers continue counter-clockwise, so pin n+1 sits bottom right.
  const right = pins.slice(half);
  const rows = Math.max(left.length, right.length);

  const Pin = ({ name, n, side }: { name?: string; n: number; side: "l" | "r" }) =>
    name ? (
      <span className={cn("flex h-[18px] min-w-0 items-center gap-1", side === "l" ? "flex-row" : "flex-row-reverse")}>
        <span className={cn("min-w-0 flex-1 truncate text-[11px]", side === "l" ? "text-right" : "text-left")}>{name}</span>
        <span className="w-3 shrink-0 text-center text-[9px] tabular-nums text-muted-foreground">{n}</span>
        <span className="h-px w-2.5 shrink-0 bg-foreground/50" />
      </span>
    ) : (
      <span className="h-[18px]" />
    );

  return (
    <div className={className}>
      <ul className="sr-only">
        {stack.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch font-mono" aria-hidden="true">
        <div className="flex flex-col justify-center py-1.5">
          {Array.from({ length: rows }, (_, i) => (
            <Pin key={i} name={left[i]} n={i + 1} side="l" />
          ))}
        </div>
        <div className="relative flex min-h-[4.75rem] w-9 items-center justify-center rounded-[3px] border border-foreground/60 bg-foreground/[0.04]">
          {/* The orientation notch at the top of the package. */}
          <span className="absolute -top-px left-1/2 h-1.5 w-3 -translate-x-1/2 rounded-b-full border border-t-0 border-foreground/60 bg-card" />
          <span className="text-[10px] tracking-widest text-muted-foreground [writing-mode:vertical-rl]">{part}</span>
        </div>
        <div className="flex flex-col justify-center py-1.5">
          {Array.from({ length: rows }, (_, i) => {
            // Bottom row of the right side is pin half+1, counting upward.
            const idx = rows - 1 - i;
            return <Pin key={i} name={right[idx]} n={half + idx + 1} side="r" />;
          })}
        </div>
      </div>
    </div>
  );
}
