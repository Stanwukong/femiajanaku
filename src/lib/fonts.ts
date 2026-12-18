import { Space_Grotesk, Inter, JetBrains_Mono, Caveat } from "next/font/google";

// "block": headings wait briefly for Space Grotesk (it is preloaded) instead of
// painting in a fallback and swapping, which re-wraps the hero headline and
// shows up as layout shift. "optional" avoided the shift too, but often left
// first visits in the fallback font. Body text (Inter) still swaps.
export const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "block",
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
