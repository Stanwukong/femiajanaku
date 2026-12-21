/**
 * The "datasheet" side of each project card. Every rating comes from copy that
 * already exists on the site (case study outcomes, experience entries); nothing
 * here is new or estimated. Projects without a measured number simply have none.
 *
 * `live` picks the card's live readout:
 * - "ping": the visitor's browser times a request to the live site
 * - "match": FootballSeer's pick for the next big match
 * - undefined: no readout (client work, source code, packages)
 */
export interface Rating {
  value: string;
  label: string;
}

export interface Datasheet {
  ratings: Rating[];
  live?: "ping" | "match";
}

export const DATASHEETS: Record<string, Datasheet> = {
  apperio: {
    live: "ping",
    ratings: [
      { value: "500k+", label: "log events a month" },
      { value: "<200ms", label: "queries over 5M+ docs" },
      { value: "99.9%", label: "uptime on AWS" },
    ],
  },
  cay: {
    ratings: [
      { value: "1.5 MB", label: "installer" },
      { value: "~6 MB", label: "RAM, Rust process" },
      { value: "1.4%", label: "of one core, idle" },
    ],
  },
  "apperio-sdk": {
    ratings: [
      { value: "70%", label: "less setup time" },
      { value: "3", label: "frameworks: Next, Express, Nest" },
    ],
  },
  footballseer: {
    live: "match",
    ratings: [
      { value: "14,205", label: "matches backtested" },
      { value: "81%", label: "hit rate on 70%+ picks" },
      { value: "83%", label: "basketball, same bar" },
    ],
  },
  // TODO(femi): Cerebro and MatchAI have no public numbers. Add any the client is happy to share.
  cerebro: { ratings: [] },
  matchai: { ratings: [] },
  fuum: { live: "ping", ratings: [{ value: "3", label: "apps: web, desktop, API" }] },
  // TODO(femi): test.app.vendbite.com no longer resolves. Swap in a working URL (or drop `url`), then turn the ping back on.
  vendbite: { ratings: [] },
  swiftship: { live: "ping", ratings: [{ value: "150+", label: "countries tracked" }] },
  cloudify: { live: "ping", ratings: [] },
  basicons: { live: "ping", ratings: [{ value: "800+", label: "icons, WCAG compliant" }] },
  vaultly: { live: "ping", ratings: [] },
};

/** A short part number for the card header, e.g. APP-25 or APPS-25. */
export function partNumber(slug: string, year: number) {
  const [first, second] = slug.split("-");
  const code = first.slice(0, 3) + (second ? second[0] : "");
  return `${code.toUpperCase()}-${String(year).slice(-2)}`;
}
