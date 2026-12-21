import { islandClear, islandStatus } from "@/lib/island-bus";

/*
 * "Show me on the page": walks the project cards an answer pointed at,
 * scrolling to each, outlining it, and narrating on the island. Any wheel,
 * touch or key from the visitor stops it.
 */

const STOP_MS = 2600;

export function runTour(
  slugs: string[],
  scrollTo: (el: HTMLElement) => void,
): { found: boolean; cancel: () => void } {
  const cards = slugs
    .map((s) => document.querySelector<HTMLElement>(`[data-project="${CSS.escape(s)}"]`))
    .filter((el): el is HTMLElement => Boolean(el));
  if (!cards.length) return { found: false, cancel: () => {} };

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => cards.forEach((c) => c.removeAttribute("data-tour"));

  const cancel = () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearTimeout(timer);
    clear();
    islandClear("tour");
    window.removeEventListener("wheel", cancel);
    window.removeEventListener("touchstart", cancel);
    window.removeEventListener("keydown", cancel);
  };

  const visit = (i: number) => {
    if (stopped) return;
    clear();
    if (i >= cards.length) {
      islandStatus({ id: "tour", text: "That's the tour", icon: "check", ttl: 2500 });
      cancel();
      return;
    }
    const card = cards[i];
    card.setAttribute("data-tour", "");
    // Cards sit in a horizontal carousel: bring this one into the strip's view too.
    const strip = card.closest<HTMLElement>("[data-carousel]");
    const slide = strip ? (card.parentElement as HTMLElement) : null;
    if (strip && slide) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      strip.scrollTo({ left: slide.offsetLeft - strip.offsetLeft - 8, behavior: reduced ? "auto" : "smooth" });
    }
    scrollTo(card);
    const name = card.getAttribute("data-project-name") ?? "Project";
    islandStatus({ id: "tour", text: `${i + 1} of ${cards.length}: ${name}`, icon: "eye", announce: true });
    timer = setTimeout(() => visit(i + 1), STOP_MS);
  };

  // Listen from the next tick, so the click that started the tour doesn't stop it.
  setTimeout(() => {
    if (stopped) return;
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchstart", cancel, { passive: true });
    window.addEventListener("keydown", cancel);
  }, 0);
  visit(0);
  return { found: true, cancel };
}
