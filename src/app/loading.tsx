/**
 * Shown while a route streams in. Instead of a spinner: a short thread that
 * tangles into a loop and pulls straight (the About section's motif), under a
 * line of copy that writes itself in letter by letter, then hands over to the
 * next. Pure CSS, so it runs before any JavaScript does. Under reduced motion
 * the first line simply sits there.
 */

// TODO(femi): swap or add lines. Each one gets an equal slot in the loop.
const LINES = ["Untangling the thread", "Pulling up the good bits", "Nearly there, NEPA permitting"];

/** Seconds each line owns in the loop. */
const SLOT = 2.4;

export default function Loading() {
  const cycle = SLOT * LINES.length;

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div role="status" className="loader" style={{ ["--cycle" as string]: `${cycle}s`, ["--slot" as string]: `${SLOT}s` }}>
        <span className="sr-only">Loading</span>

        <svg aria-hidden="true" viewBox="0 0 240 40" className="loader-thread" fill="none">
          <path
            pathLength={100}
            d="M 4 24 C 40 24, 70 24, 96 22 C 120 20, 136 4, 124 4 C 110 4, 112 32, 128 30 C 142 28, 150 22, 170 22 C 196 22, 216 24, 236 24"
          />
          <circle cx="236" cy="24" r="3.5" />
        </svg>

        <p aria-hidden="true" className="loader-lines">
          {LINES.map((line, l) => (
            <span key={line} className="loader-line">
              {Array.from(line).map((ch, i) => (
                <span
                  key={i}
                  className="loader-ch"
                  style={{ animationDelay: `${(l * SLOT + i * 0.022).toFixed(3)}s` }}
                >
                  {ch}
                </span>
              ))}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
