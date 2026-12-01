// Turns club data into the short, plain-English text the pages show:
// times ("6:30 PM"), session chips ("Mon & Wed · 5:00 PM"), place labels
// ("Near Christie"), and labels for who can join and the club type.
// Pure functions, tested in lib/format.test.ts.
import { DAYS, type Club, type Section, type Session } from "@/lib/club-schema";
import { distanceKm, timeOfDay, type Day, type EligibilityCategory } from "@/lib/filters";

type StationLike = { name: string; lat: number; lng: number };

export const DAY_FULL: Record<Day, string> = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday",
};
const DAY_SHORT: Record<Day, string> = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
};

/** "18:30" → "6:30 PM", "12:00" → "12:00 PM", "00:30" → "12:30 AM". */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function frequencyPrefix(s: Session): string {
  if (s.frequency === "biweekly") return "Every other ";
  if (s.frequency === "monthly") return "Monthly on ";
  return "";
}

/**
 * One session for the detail page, with the time of day in brackets:
 * "Thursday, 6:00 PM – 7:30 PM (evening)", "Every other Friday, 12:00 PM (afternoon)".
 */
export function formatSession(s: Session): string {
  if (!s.day) return "Schedule varies – check with the organization";
  const day = `${frequencyPrefix(s)}${DAY_FULL[s.day]}`;
  if (!s.start) return `${day} (time not listed)`;
  const time = s.end ? `${formatTime(s.start)} – ${formatTime(s.end)}` : formatTime(s.start);
  return `${day}, ${time} (${timeOfDay(s.start)})`;
}

/**
 * The clock chip on cards: "Thursday · 6:00 PM", "Mon & Wed · 5:00 PM",
 * "Mon, Tue, Thu · 9:00 AM", or "Thursday · 6:00 PM +2 more" when the times differ.
 */
export function sessionChip(sessions: Session[]): string {
  const dated = sessions.filter((s) => s.day);
  if (dated.length === 0) return "Schedule varies";

  const first = dated[0];
  const startOf = (s: Session) => (s.start ? formatTime(s.start) : "time not listed");
  const sameTime = dated.every((s) => s.start === first.start && s.frequency === first.frequency);

  if (dated.length === 1) return `${frequencyPrefix(first)}${DAY_FULL[first.day!]} · ${startOf(first)}`;
  if (sameTime) {
    const days = [...new Set(dated.map((s) => DAY_SHORT[s.day!]))];
    const list = days.length === 2 ? days.join(" & ") : days.join(", ");
    return `${frequencyPrefix(first)}${list} · ${startOf(first)}`;
  }
  return `${frequencyPrefix(first)}${DAY_FULL[first.day!]} · ${startOf(first)} +${dated.length - 1} more`;
}

/** Short text for a map pin: "Thu 6:00 PM", "Every other Fri 12:00 PM", "Schedule varies". */
export function pinLabel(sessions: Session[]): string {
  const first = sessions.find((s) => s.day);
  if (!first) return "Schedule varies";
  const day = `${first.frequency === "biweekly" ? "Every other " : ""}${DAY_SHORT[first.day!]}`;
  return first.start ? `${day} ${formatTime(first.start)}` : day;
}

/** "0.8 km", "2.4 km", "12 km". */
export function formatDistance(km: number): string {
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

/** Short who-can-join label for chips. */
export function eligibilityLabel(category: EligibilityCategory): string {
  switch (category) {
    case "open":
      return "Open to all";
    case "priority_ircc":
      return "Open to all (PR priority)";
    case "ircc_eligible":
      return "PR & refugees";
    case "ircc_and_claimants":
      return "PR, refugees & claimants";
    case "members_only":
      return "Members only";
    case "not_stated":
      return "Ask the organization";
  }
}

export function sectionLabel(section: Section): "Library" | "Agency" | "Faith-based" {
  return section === "library" ? "Library" : section === "agency" ? "Agency" : "Faith-based";
}

const NEAR_STATION_KM = 1.5;
const DISTRICTS = ["Scarborough", "North York", "Etobicoke", "East York", "York"];
const TOWNS = ["Oakville", "Thornhill", "Richmond Hill", "Port Elgin", "Markham", "Mississauga", "Vaughan"];

/**
 * The place chip: "Online", "Near Christie" (nearest subway station within
 * 1.5 km), a district from the address ("Scarborough"), "Toronto", or
 * "Outside Toronto · Oakville". The PDF's area column is not used (unreliable).
 */
export function placeLabel(club: Club, stations: StationLike[]): string {
  if (club.format === "virtual") return "Online";
  if (club.outsideToronto) {
    const town = TOWNS.find((t) => club.address?.includes(t));
    return town ? `Outside Toronto · ${town}` : "Outside Toronto";
  }
  if (club.lat !== undefined && club.lng !== undefined) {
    const point = { lat: club.lat, lng: club.lng };
    let nearest: { name: string; km: number } | undefined;
    for (const s of stations) {
      const km = distanceKm(point, s);
      if (!nearest || km < nearest.km) nearest = { name: s.name, km };
    }
    if (nearest && nearest.km <= NEAR_STATION_KM) return `Near ${nearest.name}`;
  }
  if (!club.address) return club.format === "hybrid" ? "Online or in person" : "Place not listed";
  // "North York" must be checked before "York", so match whole words in order.
  const district = DISTRICTS.find((d) => new RegExp(`\\b${d}\\b`).test(club.address!));
  return district ?? "Toronto";
}

/** "2026-11-30" → "November 30, 2026" (the date is read as a calendar date, no time zone shift). */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** Today's weekday in Toronto, whatever the server's or browser's time zone. */
export function todayInToronto(now: Date): Day {
  const short = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", weekday: "short" }).format(now);
  const day = short.slice(0, 3).toLowerCase() as Day;
  return DAYS.includes(day) ? day : "mon";
}
