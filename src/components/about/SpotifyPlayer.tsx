"use client";

import { useEffect, useId, useState } from "react";
import { ChevronDown } from "lucide-react";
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

/** Spotify's icon, shown next to the name as its design guidelines ask. */
function SpotifyLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

export function SpotifyPlayer() {
  const sectionRef = useScrollReveal<HTMLElement>();
  const { now, stats } = useSpotify();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const live = Boolean(now?.isPlaying);
  const trackId = now?.id ?? FALLBACK_TRACK_ID;
  const hasStats = Boolean(stats && (stats.topTracks.length || stats.recent.length || stats.topArtists.length));
  // The one-line summary: what's on now, or else the last thing played.
  const current = (live && now?.track) || stats?.recent[0] || null;

  return (
    <section ref={sectionRef} className="bg-muted/30 py-12 md:py-16">
      <Container size="lg">
        <div data-reveal className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {current ? (
              <Art src={current.art} className="h-12 w-12 shrink-0 rounded-md shadow-sm" />
            ) : (
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-muted">
                <SpotifyLogo className="h-5 w-5 text-[#1DB954]" />
              </span>
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                {live && (
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75 motion-safe:animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                  </span>
                )}
                {live ? "Listening now on" : "Last played on"}
                <span className="inline-flex items-center gap-1 normal-case tracking-normal text-foreground">
                  <SpotifyLogo className="h-3.5 w-3.5 text-[#1DB954]" />
                  Spotify
                </span>
              </p>
              <h2 className="truncate font-display text-base font-medium md:text-lg">
                {current ? (
                  <>
                    {current.title} <span className="text-muted-foreground">by {current.artist}</span>
                  </>
                ) : (
                  "What I've been listening to"
                )}
              </h2>
              {live && now && (
                <div className="max-w-xs">
                  <Progress now={now} />
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={panelId}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-border bg-background/80 px-4 py-2 text-sm transition-colors duration-150 hover:border-foreground/25 focus-ring sm:self-auto"
          >
            {open ? "Hide my music" : "See my music"}
            <ChevronDown
              className={cn("h-4 w-4 transition-transform duration-300 motion-reduce:transition-none", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Nothing below loads (player, artwork) until it's opened. */}
        <div id={panelId} hidden={!open}>
          {open && (
        <div className="mt-10 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-300">
        <div className={cn("grid gap-8", hasStats && "lg:grid-cols-[1.1fr_1fr]")}>
          <div className={cn(!hasStats && "mx-auto w-full max-w-screen-sm")}>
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
            <div className="grid content-start gap-8">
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
          <div className="mt-10">
            <h3 className="mb-2 font-display text-sm font-semibold">Recently played</h3>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {stats.recent.slice(0, 6).map((t) => (
                <TrackRow key={t.id} track={t} meta={ago(t.playedAt)} />
              ))}
            </ul>
          </div>
        )}
        </div>
          )}
        </div>
      </Container>
    </section>
  );
}
