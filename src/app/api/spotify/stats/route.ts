import { NextResponse } from "next/server";
import { getStats } from "@/lib/spotify";

export const dynamic = "force-dynamic";

/** Recently played plus top tracks and artists. These change slowly, so cache for 10 minutes. */
export async function GET() {
  const headers = { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" };
  try {
    const stats = await getStats();
    if (stats) return NextResponse.json(stats, { headers });
  } catch (err) {
    console.error("Spotify stats failed:", err);
  }
  return NextResponse.json({ recent: [], topTracks: [], topArtists: [] }, { headers });
}
