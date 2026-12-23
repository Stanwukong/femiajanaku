/**
 * The loading screen, shared by the first-visit intro (IntroScreen) and route
 * loading (app/loading.tsx). The FEMI mark draws itself letter by letter,
 * then fills into the logo's shape, over a line of copy that writes itself
 * in and hands over to the next. Pure CSS, so it runs before any JavaScript.
 * Under reduced motion the mark and the first line simply sit there.
 */

// TODO(femi): swap or add lines. Each one gets an equal slot in the loop.
const LINES = [
  "Hello",
  "Welcome to my part of the WWW",
  "If you're reading this then the page is loading",
  "Thanks for your patience",
];

/** Seconds each line owns in the loop. */
const SLOT = 2.4;
/** Seconds between one letter and the next. */
const STAGGER = 0.022;
/** Seconds a letter takes to arrive. */
const ARRIVE = 0.35;

/** The same strokes as the site's logo (components/ui/FemiLogo). */
const MARK = [
  "M 5 55 L 5 5 L 45 5 M 5 28 L 35 28",
  "M 60 55 L 60 5 L 100 5 M 60 30 L 90 30 M 60 55 L 100 55",
  "M 115 55 L 115 5 L 140 30 L 165 5 L 165 55",
  "M 185 5 L 225 5 M 205 5 L 205 55 M 185 55 L 225 55",
];

export function LoadingScreen({ loop = false }: { loop?: boolean }) {
  const cycle = SLOT * LINES.length;
  const pct = (s: number) => `${((s / cycle) * 100).toFixed(3)}%`;

  // Keyframes depend on how many lines there are, so they're written here.
  // A letter arrives and stays; its line leaves as one at the end of its slot.
  const keyframes = `
@keyframes loader-ch{0%{opacity:0;transform:translateY(.45em)}${pct(ARRIVE)},100%{opacity:1;transform:none}}
@keyframes loader-line{0%,${pct(SLOT - 0.3)}{opacity:1;transform:none}${pct(SLOT)},100%{opacity:0;transform:translateY(-.25em)}}`;

  return (
    <div
      role="status"
      className={loop ? "loader loader-loop" : "loader"}
      style={{ ["--cycle" as string]: `${cycle}s` }}
    >
      <span className="sr-only">Loading</span>
      <style>{keyframes}</style>

      <svg aria-hidden="true" viewBox="0 0 240 60" className="loader-mark">
        {MARK.map((d, i) => (
          <path key={i} d={d} pathLength={100} style={{ ["--i" as string]: i }} />
        ))}
      </svg>

      <p aria-hidden="true" className="loader-lines">
        {LINES.map((line, l) => (
          <span key={line} className="loader-line" style={{ animationDelay: `${l * SLOT}s` }}>
            {Array.from(line).map((ch, i) => (
              <span
                key={i}
                className="loader-ch"
                style={{ animationDelay: `${(l * SLOT + i * STAGGER).toFixed(3)}s` }}
              >
                {ch}
              </span>
            ))}
          </span>
        ))}
      </p>
    </div>
  );
}
