/*
 * Reads FootballSeer's public prediction export (the same JSON its own site
 * renders) and picks one upcoming match for the hero chip.
 * FOOTBALLSEER_DATA_URL overrides the source, e.g. for local testing.
 */

const BASE = process.env.FOOTBALLSEER_DATA_URL ?? "https://see-ball.vercel.app/data";
const REVALIDATE = 1800; // fixtures update once a day; half an hour is plenty

/** Big leagues first: a visitor is likelier to know these teams. */
const PRIORITY = ["E0", "SP1", "I1", "D1", "F1", "N1", "P1", "SC0", "E1"];

/**
 * Clubs most visitors will know, spelled as football-data.co.uk spells them.
 * A match between two of these beats one with a single big club.
 */
const BIG_CLUBS = new Set([
  "Arsenal", "Chelsea", "Liverpool", "Man City", "Man United", "Tottenham", "Newcastle",
  "Real Madrid", "Barcelona", "Ath Madrid",
  "Bayern Munich", "Dortmund",
  "Juventus", "Inter", "Milan", "Napoli",
  "Paris SG",
  "Ajax", "PSV Eindhoven", "Benfica", "Porto", "Sp Lisbon", "Celtic", "Rangers",
]);
const fame = (f: { home: string; away: string }) => Number(BIG_CLUBS.has(f.home)) + Number(BIG_CLUBS.has(f.away));

export type Outcome = "1" | "X" | "2";

interface RawFixture {
  id: string;
  league: string;
  date: string;
  time: string | null;
  home: string;
  away: string;
  p: Record<string, number>;
}

interface RawResult {
  id: string;
  score?: [number, number] | null;
}

export interface Match {
  id: string;
  league: string;
  /** Kick-off as an ISO timestamp (UTC). */
  kickoff: string;
  home: string;
  away: string;
  p: Record<Outcome, number>;
  pick: Outcome;
}

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`${BASE}/${file}`, { next: { revalidate: REVALIDATE } });
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return res.json() as Promise<T>;
}

/** football-data.co.uk times are UK local time. Convert "2026-12-18" + "20:00" to UTC. */
function londonToUtc(date: string, time: string | null): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time ?? "15:00").split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  // How far London is ahead of UTC at that moment (0 in winter, 60 in summer).
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(guess);
  const lh = Number(parts.find((p) => p.type === "hour")?.value);
  const lm = Number(parts.find((p) => p.type === "minute")?.value);
  let offset = (lh * 60 + lm) - (hh * 60 + mm);
  if (offset > 720) offset -= 1440;
  if (offset < -720) offset += 1440;
  return new Date(guess.getTime() - offset * 60_000);
}

function pickOf(p: Record<string, number>): Outcome {
  const outcomes: Outcome[] = ["1", "X", "2"];
  return outcomes.reduce((best, o) => ((p[o] ?? 0) > (p[best] ?? 0) ? o : best), "1" as Outcome);
}

export async function getFeaturedMatch(now = Date.now()): Promise<Match | null> {
  const [fixtures, leagues] = await Promise.all([
    getJson<RawFixture[]>("fixtures.json"),
    getJson<{ code: string; name: string }[]>("leagues.json"),
  ]);
  const names = new Map(leagues.map((l) => [l.code, l.name]));

  const upcoming = fixtures
    .filter((f) => f.p?.["1"] !== undefined)
    .map((f) => ({ f, kickoff: londonToUtc(f.date, f.time) }))
    // At least 15 minutes out, so there's time to make a call.
    .filter(({ kickoff }) => kickoff.getTime() > now + 15 * 60_000)
    .sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
  if (!upcoming.length) return null;

  const rank = (code: string) => {
    const i = PRIORITY.indexOf(code);
    return i === -1 ? PRIORITY.length : i;
  };
  const within = (hours: number) => upcoming.filter(({ kickoff }) => kickoff.getTime() < now + hours * 3_600_000);

  // The biggest game in the next 30 hours (both clubs famous beats one), then
  // the bigger league, then the earlier kick-off. With no famous club playing
  // that soon, the soonest big-league match within three days, else the soonest.
  const today = within(30).filter(({ f }) => fame(f) > 0);
  const best =
    [...today].sort(
      (a, b) =>
        fame(b.f) - fame(a.f) || rank(a.f.league) - rank(b.f.league) || a.kickoff.getTime() - b.kickoff.getTime(),
    )[0] ??
    [...within(72)].sort((a, b) => rank(a.f.league) - rank(b.f.league) || a.kickoff.getTime() - b.kickoff.getTime())[0] ??
    upcoming[0];

  const { f, kickoff } = best;
  const p = { "1": f.p["1"], X: f.p["X"], "2": f.p["2"] } as Record<Outcome, number>;
  return {
    id: f.id,
    league: names.get(f.league) ?? f.league,
    kickoff: kickoff.toISOString(),
    home: f.home,
    away: f.away,
    p,
    pick: pickOf(p),
  };
}

/** Final score for a match, or null if it hasn't been settled yet. */
export async function getResult(id: string): Promise<[number, number] | null> {
  const results = await getJson<RawResult[]>("results.json");
  const r = results.find((x) => x.id === id);
  return r?.score && r.score.length === 2 ? r.score : null;
}

export function outcomeOf([h, a]: [number, number]): Outcome {
  return h > a ? "1" : h < a ? "2" : "X";
}
