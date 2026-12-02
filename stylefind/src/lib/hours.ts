/*
 * Opening hours in the shop's own time zone. Hours are exactly what the retailer entered;
 * we never infer them. Returns a status the UI can show as "Open now · closes 18:00".
 */
export type Hours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", [string, string][]>>;
export type OpenStatus = { known: boolean; openNow: boolean; closesAt: string | null; opensAt: string | null; opensDay: string | null; openLaterToday: boolean };

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const DAY_NAME: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

/** Store time zone from country and longitude (good enough for the contiguous US; editable later). */
export function timezoneFor(country: string, lng: number): string {
  if (country === "GB") return "Europe/London";
  if (lng < -114.5) return "America/Los_Angeles";
  if (lng < -101.5) return "America/Denver";
  if (lng < -86.5) return "America/Chicago";
  return "America/New_York";
}

function localParts(tz: string, now: Date) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const parts = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
  const day = (parts.weekday as string).slice(0, 3).toLowerCase() as (typeof DAYS)[number];
  return { day, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export function openStatus(hours: Hours | null | undefined, tz: string, now = new Date()): OpenStatus {
  const none: OpenStatus = { known: false, openNow: false, closesAt: null, opensAt: null, opensDay: null, openLaterToday: false };
  if (!hours || Object.keys(hours).length === 0) return none;
  const { day, minutes } = localParts(tz, now);
  const today = hours[day] ?? [];
  for (const [o, c] of today) if (minutes >= toMin(o) && minutes < toMin(c)) return { known: true, openNow: true, closesAt: c, opensAt: null, opensDay: null, openLaterToday: false };
  const later = today.find(([o]) => toMin(o) > minutes);
  if (later) return { known: true, openNow: false, closesAt: null, opensAt: later[0], opensDay: null, openLaterToday: true };
  const idx = DAYS.indexOf(day);
  for (let i = 1; i <= 7; i++) {
    const d = DAYS[(idx + i) % 7];
    const first = hours[d]?.[0];
    if (first) return { known: true, openNow: false, closesAt: null, opensAt: first[0], opensDay: i === 1 ? "tomorrow" : DAY_NAME[d], openLaterToday: false };
  }
  return { ...none, known: true };
}

export function openLabel(s: OpenStatus): string | null {
  if (!s.known) return null;
  if (s.openNow) return `Open now · closes ${s.closesAt}`;
  if (s.openLaterToday) return `Opens today ${s.opensAt}`;
  if (s.opensAt) return `Closed · opens ${s.opensDay} ${s.opensAt}`;
  return "Closed";
}
