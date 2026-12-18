import { NextResponse } from "next/server";
import { getNowPlaying } from "@/lib/spotify";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40" };
  try {
    return NextResponse.json(await getNowPlaying(), { headers });
  } catch {
    return NextResponse.json({ isPlaying: false, id: null }, { headers });
  }
}
