/*
 * Spotify Web API helpers for /api/now-playing and /api/spotify/stats.
 * Needs SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REFRESH_TOKEN.
 * The refresh token comes from scripts/spotify-auth.mjs and must include the
 * scopes listed there (user-top-read for the top tracks and artists).
 */

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1";

export interface SpotifyTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  art: string | null;
  url: string;
  durationMs: number;
}

export interface NowPlaying {
  isPlaying: boolean;
  /** Same as track.id; kept at the top level for the embed. */
  id: string | null;
  title?: string;
  artist?: string;
  track?: SpotifyTrack;
  progressMs?: number;
  /** When the API answered, so the client can advance the progress bar. */
  at?: number;
}

export interface SpotifyStats {
  recent: (SpotifyTrack & { playedAt: string })[];
  topTracks: SpotifyTrack[];
  topArtists: { id: string; name: string; image: string | null; url: string; genres: string[] }[];
}

type RawImage = { url: string; width: number | null };
type RawTrack = {
  id: string;
  name: string;
  type?: string;
  duration_ms: number;
  artists: { name: string }[];
  album: { name: string; images: RawImage[] };
  external_urls: { spotify: string };
};

/** The smallest image that is still at least `min` px wide. */
function pickImage(images: RawImage[] | undefined, min = 160): string | null {
  if (!images?.length) return null;
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find((i) => (i.width ?? 0) >= min) ?? sorted[sorted.length - 1]).url;
}

export function shapeTrack(t: RawTrack): SpotifyTrack {
  return {
    id: t.id,
    title: t.name,
    artist: (t.artists ?? []).map((a) => a.name).join(", "),
    album: t.album?.name ?? "",
    art: pickImage(t.album?.images),
    url: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}`,
    durationMs: t.duration_ms,
  };
}

// One access token is reused until shortly before it expires (about an hour),
// so each visit doesn't spend a token request.
let cachedToken: { value: string; expires: number } | null = null;
// After a 429, Spotify calls pause until this time. QUOTA_EXCEEDED pauses for
// an hour and never retries on its own schedule.
let pausedUntil = 0;

export async function getAccessToken(): Promise<string | null> {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  const refresh = process.env.SPOTIFY_REFRESH_TOKEN;
  if (!id || !secret || !refresh) return null;
  if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.value;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
    cache: "no-store",
  });
  if (!res.ok) {
    // invalid_grant means the refresh token was revoked or expired.
    const body = await res.json().catch(() => ({}));
    console.error(
      `Spotify token refresh failed (${res.status} ${body.error ?? ""}). ` +
        "Run node scripts/spotify-auth.mjs again and update SPOTIFY_REFRESH_TOKEN.",
    );
    return null;
  }
  const data = await res.json();
  if (!data.access_token) return null;
  cachedToken = { value: data.access_token, expires: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000 };
  return cachedToken.value;
}

export async function spotifyGet<T>(token: string, path: string): Promise<{ status: number; data: T | null }> {
  if (Date.now() < pausedUntil) return { status: 429, data: null };
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 200) return { status: 200, data: (await res.json()) as T };

  if (res.status === 429) {
    const body = await res.json().catch(() => ({}));
    const reason = body?.error?.reason ?? body?.reason;
    const wait = reason === "QUOTA_EXCEEDED" ? 3600 : Number(res.headers.get("retry-after")) || 30;
    pausedUntil = Date.now() + wait * 1000;
    console.error(`Spotify 429${reason ? ` (${reason})` : ""} on ${path}; pausing calls for ${wait}s.`);
  } else if (res.status === 401) {
    cachedToken = null;
  } else if (res.status === 403) {
    console.error(
      `Spotify 403 on ${path}. Likely causes: the app owner's account isn't Premium, ` +
        "the account isn't on the app's User Management list, or the refresh token lacks a scope " +
        "(re-run scripts/spotify-auth.mjs).",
    );
  } else if (res.status !== 204) {
    console.error(`Spotify ${res.status} on ${path}.`);
  }
  return { status: res.status, data: null };
}

export async function getNowPlaying(): Promise<NowPlaying> {
  const token = await getAccessToken();
  if (!token) return { isPlaying: false, id: null };

  const now = await spotifyGet<{ is_playing: boolean; progress_ms: number; item: RawTrack | null }>(
    token,
    "/me/player/currently-playing",
  );
  // Only tracks (not podcasts or ads) have an id we can embed.
  if (now.data?.item?.type === "track" && now.data.item.id) {
    const track = shapeTrack(now.data.item);
    return {
      isPlaying: Boolean(now.data.is_playing),
      id: track.id,
      title: track.title,
      artist: track.artist,
      track,
      progressMs: now.data.progress_ms,
      at: Date.now(),
    };
  }

  // Nothing playing (204): fall back to the last played track.
  const recent = await spotifyGet<{ items: { track: RawTrack }[] }>(token, "/me/player/recently-played?limit=1");
  const last = recent.data?.items?.[0]?.track;
  if (last?.id) {
    const track = shapeTrack(last);
    return { isPlaying: false, id: track.id, title: track.title, artist: track.artist, track };
  }
  return { isPlaying: false, id: null };
}

export async function getStats(): Promise<SpotifyStats | null> {
  const token = await getAccessToken();
  if (!token) return null;

  const [recent, tracks, artists] = await Promise.all([
    spotifyGet<{ items: { track: RawTrack; played_at: string }[] }>(token, "/me/player/recently-played?limit=20"),
    spotifyGet<{ items: RawTrack[] }>(token, "/me/top/tracks?time_range=short_term&limit=6"),
    spotifyGet<{
      items: { id: string; name: string; images?: RawImage[]; genres?: string[]; external_urls?: { spotify: string } }[];
    }>(token, "/me/top/artists?time_range=short_term&limit=6"),
  ]);

  // Recently played repeats a song for every play; keep the latest play of each.
  const seen = new Set<string>();
  const recentTracks: SpotifyStats["recent"] = [];
  for (const item of recent.data?.items ?? []) {
    if (!item.track?.id || seen.has(item.track.id)) continue;
    seen.add(item.track.id);
    recentTracks.push({ ...shapeTrack(item.track), playedAt: item.played_at });
    if (recentTracks.length === 6) break;
  }

  return {
    recent: recentTracks,
    topTracks: (tracks.data?.items ?? []).filter((t) => t?.id).map(shapeTrack),
    topArtists: (artists.data?.items ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      image: pickImage(a.images, 120),
      url: a.external_urls?.spotify ?? `https://open.spotify.com/artist/${a.id}`,
      genres: (a.genres ?? []).slice(0, 2),
    })),
  };
}
