/** Lagos time helpers, shared by the hero time line, the rail clock and the island. */

export const LAGOS_TZ = "Africa/Lagos";

export interface LagosTime {
  hour: number; // 0 to 23
  minute: number;
  /** e.g. "7:53am" */
  label: string;
  period: "night" | "morning" | "afternoon" | "evening";
}

const formatter =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: LAGOS_TZ,
        hour: "numeric",
        minute: "2-digit",
        hourCycle: "h23",
      })
    : null;

export function getLagosTime(date = new Date()): LagosTime {
  let hour = date.getUTCHours() + 1; // Lagos is UTC+1 all year, no daylight saving
  let minute = date.getUTCMinutes();
  if (formatter) {
    const parts = formatter.formatToParts(date);
    hour = Number(parts.find((p) => p.type === "hour")?.value ?? hour);
    minute = Number(parts.find((p) => p.type === "minute")?.value ?? minute);
  }
  hour = hour % 24;

  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const label = `${h12}:${String(minute).padStart(2, "0")}${hour < 12 ? "am" : "pm"}`;

  const period: LagosTime["period"] =
    hour >= 20 || hour < 6
      ? "night"
      : hour < 12
        ? "morning"
        : hour < 17
          ? "afternoon"
          : "evening";

  return { hour, minute, label, period };
}
