"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { playSound, setSoundEnabled } from "@/lib/sound";
import { useSoundEnabled } from "@/hooks/useSoundEnabled";
import { cn } from "@/lib/utils";

export function toggleSound(current: boolean) {
  setSoundEnabled(!current);
  // Confirm "on" audibly; going quiet stays quiet.
  if (!current) playSound("toggle", { force: true });
}

/** Round sound button. Off by default; the choice persists across visits. */
export function SoundToggle({ className }: { className?: string }) {
  const on = useSoundEnabled();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const base = cn(
    "flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/80 backdrop-blur-sm",
    "text-muted-foreground transition-[color,background-color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.94] focus-ring",
    className
  );

  if (!mounted) return <span className={base} aria-hidden="true" />;

  return (
    <button
      type="button"
      onClick={() => toggleSound(on)}
      aria-label="Interface sounds"
      aria-pressed={on}
      data-tooltip={on ? "Sound on" : "Sound off"}
      className={base}
    >
      {on ? (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      ) : (
        <VolumeX className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
