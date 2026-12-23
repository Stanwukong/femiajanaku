"use client";

import { SoundToggle } from "@/components/ui/SoundToggle";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

/** Desktop only: the sound and theme buttons, top right. Below 1024px they live in the top nav. */
export function TopControls() {
  return (
    <div className="fixed right-20 top-5 z-50 hidden items-center gap-2 lg:flex">
      <SoundToggle />
      <ThemeToggle />
    </div>
  );
}
