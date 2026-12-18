import { playSound } from "@/lib/sound";

/*
 * Theme switching with a bit of Lagos in it.
 *
 * Light to dark is "NEPA took light": the page flickers twice like a power cut,
 * the generator hums (if sound is on), and dark mode comes on.
 * Dark to light is "Up NEPA!": light floods back in as a circle growing from
 * the button, using the View Transitions API where the browser supports it.
 *
 * Under reduced motion both directions switch instantly. The flicker is two
 * soft dips in under half a second, well inside the three-flashes-a-second
 * limit in WCAG 2.3.1.
 */

/** Marks every theme button (there is one per layout: phone, tablet, desktop). */
export const THEME_BUTTON_ATTR = "data-theme-toggle";

type Theme = "light" | "dark";

/** Put the class on <html> right away, so a view transition captures the new state. */
function applyClass(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;
}

function flicker(): Promise<void> {
  return new Promise((resolve) => {
    const veil = document.createElement("div");
    veil.setAttribute("aria-hidden", "true");
    veil.style.cssText =
      "position:fixed;inset:0;z-index:2147483646;pointer-events:none;background:#000;opacity:0";
    document.body.appendChild(veil);
    const anim = veil.animate(
      [
        { opacity: 0, offset: 0 },
        { opacity: 0.55, offset: 0.18 },
        { opacity: 0.08, offset: 0.36 },
        { opacity: 0.6, offset: 0.62 },
        { opacity: 0.2, offset: 0.8 },
        { opacity: 0.85, offset: 1 },
      ],
      { duration: 460, easing: "linear", fill: "forwards" }
    );
    anim.onfinish = () => {
      resolve();
      // Fade the veil off once the dark theme is underneath it.
      requestAnimationFrame(() => {
        const out = veil.animate([{ opacity: 0.85 }, { opacity: 0 }], {
          duration: 260,
          easing: "ease-out",
          fill: "forwards",
        });
        out.onfinish = () => veil.remove();
      });
    };
  });
}

/**
 * Switch theme from `current` to the other one. `setTheme` is next-themes'
 * setter, called so the choice persists. `origin` is where the light-up
 * circle starts; it defaults to the theme button.
 */
export async function switchTheme(
  current: string | undefined,
  setTheme: (t: string) => void,
  origin?: { x: number; y: number }
) {
  const next: Theme = current === "dark" ? "light" : "dark";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const commit = () => {
    applyClass(next);
    setTheme(next);
  };

  if (reduced) {
    commit();
    return;
  }

  if (next === "dark") {
    playSound("hum");
    await flicker();
    commit();
    return;
  }

  playSound("toggle");
  type VTDocument = Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };
  const doc = document as VTDocument;
  if (!doc.startViewTransition) {
    commit();
    return;
  }

  if (!origin) {
    // The theme button that's actually on screen at this width.
    const btn = Array.from(document.querySelectorAll<HTMLElement>(`[${THEME_BUTTON_ATTR}]`))
      .find((el) => el.offsetParent !== null)
      ?.getBoundingClientRect();
    origin = btn
      ? { x: btn.left + btn.width / 2, y: btn.top + btn.height / 2 }
      : { x: window.innerWidth - 40, y: 40 };
  }
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y)
  );

  // Scope the CSS that turns off the page-navigation crossfade to this switch.
  const root = document.documentElement;
  root.classList.add("theme-vt");
  const vt = doc.startViewTransition(commit);
  try {
    await vt.ready;
    const anim = root.animate(
      {
        clipPath: [
          `circle(0px at ${origin.x}px ${origin.y}px)`,
          `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
        ],
      },
      { duration: 520, easing: "cubic-bezier(0.33, 1, 0.68, 1)", pseudoElement: "::view-transition-new(root)" }
    );
    await anim.finished;
  } catch {
    // Transition skipped (e.g. another one started): the theme is already set.
  } finally {
    root.classList.remove("theme-vt");
  }
}
