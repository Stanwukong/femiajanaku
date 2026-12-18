import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { COLORS, type Matrix } from "../matrix";

export interface GameProps {
  /** Leave the game and go back to the island menu. */
  onExit: () => void;
}

export interface GameEntry {
  id: string;
  name: string;
  /** One short line under the name in the menu. */
  blurb: string;
  /** Draws a still frame into a small matrix for the menu (PREVIEW_COLS x PREVIEW_ROWS). */
  preview: (m: Matrix) => void;
  /** Loaded only when someone presses play. */
  component: ComponentType<GameProps>;
}

export const PREVIEW_COLS = 30;
export const PREVIEW_ROWS = 12;

/*
 * To add a game: build a component that takes GameProps, then add an entry
 * here with a preview. Nothing else needs to change.
 */
export const GAMES: GameEntry[] = [
  {
    id: "bughunt",
    name: "Bug Hunt",
    blurb: "Bugs are shipping. Hold to fire.",
    preview: (m) => {
      const bug = ["#.#", ".#.", "#.#"];
      m.sprite(5, 1, bug);
      m.sprite(14, 3, bug);
      m.sprite(22, 0, bug);
      m.set(15, 6, COLORS.accent);
      m.set(15, 8, COLORS.accent);
      m.sprite(14, 10, [".#.", "###"], COLORS.accent);
    },
    component: dynamic(() => import("./BugHunt"), { ssr: false }),
  },
  {
    id: "penalty",
    name: "Penalty",
    blurb: "Five shots. Beat the keeper.",
    preview: (m) => {
      for (let x = 5; x <= 24; x++) m.set(x, 1, COLORS.mid);
      for (let y = 1; y <= 7; y++) {
        m.set(5, y, COLORS.mid);
        m.set(24, y, COLORS.mid);
      }
      m.sprite(16, 4, [".#.", "###", "#.#"]);
      m.set(11, 3, COLORS.accent);
      m.set(13, 6, COLORS.accentDim);
      m.set(14, 9, COLORS.accentDim);
      m.sprite(14, 10, ["##", "##"], COLORS.accent);
    },
    component: dynamic(() => import("./Penalty"), { ssr: false }),
  },
];
