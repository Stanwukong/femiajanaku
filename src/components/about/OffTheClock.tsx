"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useSpotify } from "@/hooks/useSpotify";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

type Item =
  | { kind: "image"; src: string; alt: string }
  | { kind: "album"; tone: string; art?: string | null }
  | { kind: "book"; tone: string; title: string }
  | { kind: "chart" };

interface Folder {
  id: string;
  name: string;
  caption: React.ReactNode;
  tone: string;
  items: Item[];
}

/* Where each item lands when the folder fans open: x/y in % of the tile, r in deg. */
const FAN = [
  { x: -62, y: -70, r: -13 },
  { x: 0, y: -88, r: 2 },
  { x: 62, y: -66, r: 13 },
];

const FOLDERS: Folder[] = [
  {
    id: "repeat",
    name: "On repeat",
    tone: "bg-amber-300 dark:bg-amber-500",
    // Drawn records until Spotify answers; then the art of your top tracks this month.
    items: [
      { kind: "album", tone: "from-rose-400 to-orange-300" },
      { kind: "album", tone: "from-sky-500 to-indigo-600" },
      { kind: "album", tone: "from-emerald-400 to-teal-700" },
    ],
    caption: "What I code to. The full player is just above.",
  },
  {
    id: "reading",
    name: "Reading",
    tone: "bg-sky-300 dark:bg-sky-600",
    // TODO(femi): put the books you're actually reading here (title on each cover).
    items: [
      { kind: "book", tone: "bg-orange-700", title: "Now reading" },
      { kind: "book", tone: "bg-neutral-800", title: "Last finished" },
      { kind: "book", tone: "bg-emerald-800", title: "Up next" },
    ],
    caption: "Mostly how good products and good teams get made.",
  },
  {
    id: "football",
    name: "Football",
    tone: "bg-emerald-300 dark:bg-emerald-600",
    // TODO(femi): add real FootballSeer chart screenshots alongside the app shot.
    items: [
      { kind: "image", src: "/footballseer.png", alt: "FootballSeer predictions" },
      { kind: "chart" },
      { kind: "image", src: "/footballseer.png", alt: "FootballSeer match view" },
    ],
    caption: (
      <>
        Models that try to call the weekend&apos;s matches.{" "}
        <Link href="/projects/footballseer" className="rounded-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-ring">See FootballSeer</Link>.
      </>
    ),
  },
  {
    id: "side",
    name: "Side quests",
    tone: "bg-violet-300 dark:bg-violet-600",
    // TODO(femi): pick the side builds you want here; these use the existing project shots.
    items: [
      { kind: "image", src: "/basicons.png", alt: "Basicons" },
      { kind: "image", src: "/vaultly.png", alt: "Vaultly" },
      { kind: "image", src: "/cloudup.png", alt: "Cloudify" },
    ],
    caption: (
      <>
        Small builds like <Link href="/projects/basicons" className="rounded-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-ring">Basicons</Link> and{" "}
        <Link href="/projects/vaultly" className="rounded-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-ring">Vaultly</Link>.
      </>
    ),
  },
];

function ItemFace({ item }: { item: Item }) {
  switch (item.kind) {
    case "image":
      return (
        <Image src={item.src} alt="" fill sizes="160px" className="object-cover object-left-top" />
      );
    case "album":
      if (item.art) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={item.art} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />;
      }
      return (
        <span className={cn("absolute inset-0 bg-gradient-to-br", item.tone)}>
          <span className="absolute inset-[22%] rounded-full bg-black/80 ring-4 ring-black/20">
            <span className="absolute inset-[38%] rounded-full bg-white/80" />
          </span>
        </span>
      );
    case "book":
      return (
        <span className={cn("absolute inset-0 flex items-end p-2", item.tone)}>
          <span className="absolute inset-y-0 left-1.5 w-px bg-white/25" />
          <span className="text-[10px] font-semibold uppercase leading-tight tracking-wide text-white/90">
            {item.title}
          </span>
        </span>
      );
    case "chart":
      return (
        <span className="absolute inset-0 flex items-end gap-1 bg-card p-2">
          {[38, 62, 45, 80, 56, 70].map((h, i) => (
            <span
              key={i}
              className="flex-1 rounded-sm bg-emerald-500/80"
              style={{ height: `${h}%` }}
            />
          ))}
        </span>
      );
  }
}

function FolderTile({ folder }: { folder: Folder }) {
  const [open, setOpen] = useState(false);
  const shape = folder.items[0]?.kind === "book" ? "aspect-[3/4]" : "aspect-square";

  return (
    <li data-reveal className="flex flex-col">
      <button
        type="button"
        aria-pressed={open}
        aria-label={`Peek inside ${folder.name}`}
        data-open={open}
        data-no-press=""
        onClick={() => {
          setOpen((o) => !o);
          playSound(open ? "close" : "open");
        }}
        className="group relative mx-auto mt-20 block aspect-[5/4] w-full max-w-[13rem] rounded-xl focus-ring"
      >
        {/* Back of the folder, with its tab */}
        <span aria-hidden="true" className={cn("absolute inset-0 rounded-xl", folder.tone)}>
          <span className={cn("absolute -top-2.5 left-3 h-4 w-[42%] rounded-t-lg", folder.tone)} />
        </span>

        {/* Items, tucked behind the front until the folder opens */}
        {folder.items.map((item, i) => {
          const f = FAN[i % FAN.length];
          return (
            <span
              key={i}
              aria-hidden="true"
              style={
                {
                  "--ox": `${f.x}%`,
                  "--oy": `${f.y}%`,
                  "--or": `${f.r}deg`,
                  "--cr": `${(i - 1) * 3}deg`,
                  transitionDelay: `${i * 40}ms`,
                } as React.CSSProperties
              }
              className={cn(
                "absolute left-1/2 top-[14%] w-[46%] -ml-[23%] overflow-hidden rounded-md bg-card shadow-md ring-1 ring-black/5",
                shape,
                "[transform:translate(0,0)_rotate(var(--cr))]",
                "transition-transform duration-300 ease-[cubic-bezier(0.32,1.25,0.6,1)] motion-reduce:transition-none",
                "[@media(hover:hover)]:group-hover:[transform:translate(var(--ox),var(--oy))_rotate(var(--or))]",
                "group-focus-visible:[transform:translate(var(--ox),var(--oy))_rotate(var(--or))]",
                "group-data-[open=true]:[transform:translate(var(--ox),var(--oy))_rotate(var(--or))]",
              )}
            >
              <ItemFace item={item} />
            </span>
          );
        })}

        {/* Front of the folder */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-x-0 bottom-0 h-[62%] origin-bottom rounded-xl shadow-[0_-1px_0_rgba(255,255,255,0.35)_inset]",
            folder.tone,
            "brightness-[1.04] transition-transform duration-300 ease-out motion-reduce:transition-none",
            "[@media(hover:hover)]:group-hover:[transform:perspective(600px)_rotateX(-14deg)]",
            "group-focus-visible:[transform:perspective(600px)_rotateX(-14deg)]",
            "group-data-[open=true]:[transform:perspective(600px)_rotateX(-14deg)]",
          )}
        />
      </button>

      <h3 className="mt-4 text-center font-display font-semibold">{folder.name}</h3>
      <p className="mx-auto mt-1 max-w-[24ch] text-center text-sm text-muted-foreground">
        {folder.caption}
      </p>
    </li>
  );
}

/**
 * "Off the clock": what I do outside work, as folders whose contents fan out
 * on hover, focus, or tap. The captions say everything in plain text, so
 * nothing is hidden behind the interaction.
 */
export function OffTheClock() {
  const sectionRef = useScrollReveal<HTMLElement>();
  const { stats } = useSpotify();
  // Real album art from this month's top tracks, once Spotify answers.
  const arts = (stats?.topTracks ?? []).map((t) => t.art).filter(Boolean) as string[];
  const folders = arts.length
    ? FOLDERS.map((f) =>
        f.id === "repeat"
          ? {
              ...f,
              items: f.items.map((item, i) => (item.kind === "album" ? { ...item, art: arts[i] ?? null } : item)),
            }
          : f,
      )
    : FOLDERS;

  return (
    <section ref={sectionRef} className="py-[var(--section-gap)]">
      <Container size="lg">
        <p className="mb-4 text-xs uppercase tracking-widest text-muted-foreground">Off the clock</p>
        <h2 className="text-h2">
          When I&apos;m not <span className="text-accent">shipping.</span>
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {folders.map((folder) => (
            <FolderTile key={folder.id} folder={folder} />
          ))}
        </ul>
      </Container>
    </section>
  );
}
