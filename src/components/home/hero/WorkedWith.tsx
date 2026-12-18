import { cn } from "@/lib/utils";

/*
 * Company wordmarks. Text for now, styled per company so they read as marks.
 * TODO(femi): add logo SVGs (public/logos/*.svg) and swap them in; keep the
 * muted-at-rest, full-colour-on-hover behaviour.
 */
const COMPANIES: { name: string; note: string; href?: string; className: string }[] = [
  { name: "Bles", note: "Bles Software, where I work now", href: "https://www.bles-software.com/", className: "font-display font-bold tracking-tight" },
  { name: "Apperio", note: "Apperio, which I founded", href: "https://apperio.dev/", className: "font-display font-semibold" },
  { name: "Vesti", note: "Vesti, fintech, 2025", className: "font-body font-bold tracking-tight" },
  { name: "VendBite", note: "VendBite, events, 2024", className: "font-display font-medium italic" },
  { name: "LykDat", note: "LykDat, Amsterdam, 2022 to 2023", className: "font-mono font-semibold tracking-tighter" },
];

export function WorkedWith({ className }: { className?: string }) {
  return (
    <div className={className}>
      <p className="mb-3 text-xs text-muted-foreground">Worked with</p>
      <ul className="flex flex-wrap items-center gap-x-7 gap-y-3">
        {COMPANIES.map((c) => {
          const mark = (
            <span
              className={cn(
                "text-lg text-muted-foreground transition-colors duration-200",
                "group-hover:text-foreground group-focus-visible:text-foreground",
                c.className
              )}
            >
              {c.name}
            </span>
          );
          return (
            <li key={c.name}>
              {c.href ? (
                <a
                  href={c.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-tooltip={c.note}
                  aria-label={`${c.name} (opens in a new tab)`}
                  className="group focus-ring"
                >
                  {mark}
                </a>
              ) : (
                <span data-tooltip={c.note} className="group">
                  {mark}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
