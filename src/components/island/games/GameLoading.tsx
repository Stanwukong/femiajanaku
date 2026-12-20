import { Loader2 } from "lucide-react";

/**
 * Shown while a game's code downloads after Play is pressed. Same size as
 * GameShell (header row plus a 64 by 34 canvas), so the island doesn't jump.
 */
export function GameLoading() {
  return (
    <div className="w-[min(320px,calc(100vw-3rem))]" role="status">
      <div className="mb-2 h-6" />
      <div className="flex aspect-[64/34] w-full flex-col items-center justify-center gap-2 rounded-xl bg-black text-xs text-neutral-300">
        <Loader2 className="h-5 w-5 text-amber-400 motion-safe:animate-spin" aria-hidden="true" />
        Loading game
      </div>
    </div>
  );
}
