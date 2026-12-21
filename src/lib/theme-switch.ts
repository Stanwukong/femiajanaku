import { playSound } from "@/lib/sound";

/*
 * Theme switching with a bit of Lagos in it.
 *
 * Light to dark is "NEPA took light" (the generator hums if sound is on), and
 * dark to light is "Up NEPA!". Both directions reveal the new theme as a circle
 * growing from the button, using the View Transitions API where the browser
 * supports it. Under reduced motion both directions switch instantly.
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

/**
 * Switch theme from `current` to the other one. `setTheme` is next-themes'
 * setter, called so the choice persists. `origin` is where the reveal
 * circle starts; it defaults to the theme button.
 */
export async function switchTheme(
  current: string | undefined,
  setTheme: (t: string) => void,
  origin?: { x: number; y: number }
) {
  const next: Theme = current === "dark" ? "light" : "dark";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Colour transitions on cards, borders and the dot grid would otherwise run
  // inside the reveal and show as a flicker, so they're paused for the switch.
  const freeze = document.createElement("style");
  freeze.textContent = "*,*::before,*::after{transition:none!important}";
  const thaw = () =>
    requestAnimationFrame(() => requestAnimationFrame(() => freeze.remove()));

  const commit = () => {
    document.head.appendChild(freeze);
    applyClass(next);
    setTheme(next);
  };

  if (reduced) {
    commit();
    thaw();
    return;
  }

  // Going dark, the generator hums (only if sound is on).
  playSound(next === "dark" ? "hum" : "toggle");
  type VTDocument = Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };
  const doc = document as VTDocument;
  if (!doc.startViewTransition) {
    commit();
    thaw();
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
    thaw();
  }
}
