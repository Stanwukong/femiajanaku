import { NextResponse } from "next/server";
import { getFeaturedMatch, getResult } from "@/lib/footballseer";

export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9-]{3,120}$/;

/**
 * GET /api/match            one upcoming match with FootballSeer's pick
 * GET /api/match?check=<id> the final score of a past match, if settled
 */
export async function GET(req: Request) {
  const check = new URL(req.url).searchParams.get("check");
  const headers = { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" };
  try {
    if (check) {
      if (!ID.test(check)) return NextResponse.json({ error: "bad id" }, { status: 400 });
      return NextResponse.json({ id: check, score: await getResult(check) }, { headers });
    }
    return NextResponse.json({ match: await getFeaturedMatch() }, { headers });
  } catch {
    return NextResponse.json({ match: null, score: null }, { headers });
  }
}
