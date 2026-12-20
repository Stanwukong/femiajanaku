"use client";

import dynamic from "next/dynamic";

// Loaded after the page is interactive. It's fixed to the bottom, so it takes no
// layout space and its late arrival can't shift anything.
const Island = dynamic(() => import("./Island"), { ssr: false });

export function IslandLoader() {
  return <Island />;
}
