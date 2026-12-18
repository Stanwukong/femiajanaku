"use client";

import { useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useSpotify } from "@/hooks/useSpotify";
import { cn } from "@/lib/utils";
import type { NowPlaying, SpotifyTrack } from "@/lib/spotify";

// Shown until the API answers, or if Spotify isn't configured.
const FALLBACK_TRACK_ID = "7lNFaTHV5IH8xaSXPqllOn";

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

function Art({ src, className }: { src: string | null; className?: string }) {
  return src ? (
    // Spotify's CDN already serves sized images, so skip next/image here.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async" className={cn("object-cover", className)} />
  ) : (
    <span className={cn("block bg-muted", className)} />
  );
}

/** A thin bar that keeps moving between polls while a song plays. */
function Progress({ now }: { now: NowPlaying }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const duration = now.track?.durationMs ?? 0;
  if (!duration || now.progressMs === undefined) return null;
  const elapsed = Math.min(duration, now.progressMs + (Date.now() - (now.at ?? Date.now())));
  return (
    <span className="mt-2 block h-1 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
      <span
        className="block h-full origin-left rounded-full bg-emerald-500 transition-transform duration-1000 ease-linear motion-reduce:transition-none"
        style={{ transform: `scaleX(${elapsed / duration})` }}
      />
    </span>
  );
}

function TrackRow({ track, lead, meta }: { track: SpotifyTrack; lead?: string; meta?: string }) {
  return (
    <li>
      <a
        href={track.url}
        target="_blank"
        rel="noopener noreferrer"
        data-tooltip="Open in Spotify"
        className="group flex items-center gap-3 rounded-lg p-1.5 transition-colors duration-150 hover:bg-foreground/5 focus-ring"
      >
        {lead && (
          <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">{lead}</span>
        )}
        <Art src={track.art} className="h-10 w-10 shrink-0 rounded-md shadow-sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{track.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{track.artist}</span>
        </span>
        {meta && <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>}
        <span className="sr-only"> (opens Spotify in a new tab)</span>
      </a>
    </li>
  );
}

export function SpotifyPlayer() {
  const sectionRef = useScrollReveal<HTMLElement>();
  const { now, stats } = useSpotify();
  const live = Boolean(now?.isPlaying);
  const trackId = now?.id ?? FALLBACK_TRACK_ID;
  const hasStats = Boolean(stats && (stats.topTracks.length || stats.recent.length || stats.topArtists.length));

  return (
    <section ref={sectionRef} className="bg-muted/30 py-[var(--section-gap)]">
      <Container size="lg">
        <p className="mb-4 text-xs uppercase tracking-widest text-muted-foreground" data-reveal>
          {live ? (
            <span className="inline-flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
              </span>
              Live on Spotify
            </span>
          ) : (
            "Vibes"
          )}
        </p>
        <h2 className="text-h3 mb-8" data-reveal>
          {live ? "What I'm " : "What I've been "}
          <span className="text-accent">listening to.</span>
        </h2>

        <div className={cn("grid gap-8", hasStats && "lg:grid-cols-[1.1fr_1fr]")}>
          <div data-reveal className={cn(!hasStats && "mx-auto w-full max-w-screen-sm")}>
            {live && now?.track && (
              <div className="mb-3 rounded-xl border border-border bg-card p-3">
                <p className="text-xs text-muted-foreground">Playing right now</p>
                <p className="truncate text-sm font-medium">
                  {now.track.title} <span className="text-muted-foreground">by {now.track.artist}</span>
                </p>
                <Progress now={now} />
              </div>
            )}
            <iframe
              key={trackId}
              data-testid="embed-iframe"
              title={now?.title ? `${now.title} by ${now.artist}` : "Spotify player"}
              style={{ borderRadius: "12px" }}
              src={`https://open.spotify.com/embed/track/${trackId}?utm_source=generator`}
              width="100%"
              height="352"
              frameBorder="0"
              allowFullScreen
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          </div>

          {hasStats && stats && (
            <div className="grid content-start gap-8" data-reveal>
              {stats.topTracks.length > 0 && (
                <div>
                  <h3 className="mb-2 font-display text-sm font-semibold">On repeat this month</h3>
                  <ol>
                    {stats.topTracks.slice(0, 5).map((t, i) => (
                      <TrackRow key={t.id} track={t} lead={String(i + 1)} />
                    ))}
                  </ol>
                </div>
              )}

              {stats.topArtists.length > 0 && (
                <div>
                  <h3 className="mb-3 font-display text-sm font-semibold">Top artists</h3>
                  <ul className="flex flex-wrap gap-4">
                    {stats.topArtists.slice(0, 6).map((a) => (
                      <li key={a.id}>
                        <a
                          href={a.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-tooltip={a.genres.length ? a.genres.join(", ") : "Open in Spotify"}
                          className="group flex w-16 flex-col items-center gap-1.5 rounded-lg focus-ring"
                        >
                          <Art
                            src={a.image}
                            className="h-14 w-14 rounded-full ring-2 ring-transparent transition-[transform,box-shadow] duration-200 ease-out group-hover:scale-105 group-hover:ring-emerald-500/60"
                          />
                          <span className="w-full truncate text-center text-xs">{a.name}</span>
                          <span className="sr-only"> (opens Spotify in a new tab)</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {stats && stats.recent.length > 0 && (
          <div className="mt-10" data-reveal>
            <h3 className="mb-2 font-display text-sm font-semibold">Recently played</h3>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {stats.recent.slice(0, 6).map((t) => (
                <TrackRow key={t.id} track={t} meta={ago(t.playedAt)} />
              ))}
            </ul>
          </div>
        )}
      </Container>
    </section>
  );
}
