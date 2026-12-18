import { Space_Grotesk, Inter, JetBrains_Mono, Caveat } from "next/font/google";

// "optional": the headline is the first thing painted, and swapping fonts under
// it re-wraps the lines (layout shift). The font is preloaded, so it is usually
// ready in time; on a slow first visit the metric-matched fallback stays for
// that page load and Space Grotesk is used from cache afterwards.
export const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "optional",
  variable: "--font-display",
});

export const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

/** Handwritten notes (signature caption, annotations). Small and below the fold, so not preloaded. */
export const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
  preload: false,
  variable: "--font-hand",
});
