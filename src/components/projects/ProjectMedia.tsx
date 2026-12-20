"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ProjectCover } from "@/components/projects/ProjectCover";
import { cn } from "@/lib/utils";
import type { Project } from "@/types";

const zoom =
  "transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100";

/** A muted loop that only plays while it's on screen. */
function InViewVideo({ src, poster, label }: { src: string; poster?: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // poster only
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      className={cn("absolute inset-0 h-full w-full object-cover", zoom)}
    />
  );
}

/**
 * Project media inside a soft rounded frame. Handles a single image, a short
 * video, or several screens with small previous/next dots. Falls back to the
 * typographic cover when there's nothing we can show.
 */
export function ProjectMedia({ project, sizes }: { project: Project; sizes: string }) {
  const screens = [project.image, ...(project.screens ?? [])].filter(Boolean) as string[];
  const [index, setIndex] = useState(0);

  let media: React.ReactNode;
  if (project.video) {
    media = <InViewVideo src={project.video} poster={project.image} label={`${project.name} in use`} />;
  } else if (screens.length) {
    media = screens.map((src, i) => (
      <Image
        key={src}
        src={src}
        alt={i === 0 ? project.name : `${project.name}, screen ${i + 1}`}
        fill
        sizes={sizes}
        aria-hidden={i !== index}
        className={cn(
          "object-cover transition-opacity duration-300 ease-out",
          i === index ? "opacity-100" : "opacity-0",
          zoom,
        )}
      />
    ));
  } else {
    media = <ProjectCover project={project} />;
  }

  return (
    <div className="p-2 pb-0">
      <div
        className="relative aspect-video overflow-hidden rounded-md bg-muted ring-1 ring-inset ring-border/70"
        style={{ viewTransitionName: `project-image-${project.slug}` }}
      >
        {media}

        {!project.video && screens.length > 1 && (
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1 rounded-full bg-background/80 px-1.5 py-1 backdrop-blur-sm">
            {screens.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show screen ${i + 1} of ${screens.length}`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className="grid h-4 w-4 place-items-center rounded-full focus-ring"
              >
                <span
                  className={cn(
                    "block h-1.5 w-3 rounded-full bg-foreground transition-[transform,opacity] duration-200 ease-out",
                    i === index ? "opacity-90" : "scale-x-50 opacity-35",
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
