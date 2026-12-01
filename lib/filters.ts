// The one place that decides which clubs match the user's filters, and in
// what order they are listed. The Find page uses it now; the chatbot
// (ask-chatbot spec) will reuse it, so both always follow the same rules.
//
// Pure module: no React and no browser APIs, so it is easy to test.
// Rules are described in specs/find-and-detail/design.md ("lib/filters.ts").
import { DAYS, type Club, type Session } from "@/lib/club-schema";

export type Day = (typeof DAYS)[number]; // "mon" | "tue" | … | "sun"
export type EligibilityCategory = Club["eligibilityCategory"];
export type TimeOfDay = "morning" | "afternoon" | "evening";
export type StatusChoice = "pr_or_protected" | "refugee_claimant" | "other_status";
export type LatLng = { lat: number; lng: number };
export type ReferencePoint = LatLng & { kind: "me" | "station"; label: string };

export interface Filters {
  day?: Day;
  timeOfDay?: TimeOfDay;
  near?: ReferencePoint | { kind: "online" };
  status?: StatusChoice;
  programType?: "conversation" | "esl_class";
  womenOnly: boolean;
  includeOutsideToronto: boolean;
}

export const DEFAULT_FILTERS: Filters = { womenOnly: false, includeOutsideToronto: false };

export interface ClubMatch {
  club: Club;
  sessions: Session[]; // the sessions that match day/time (all of them when no day/time filter)
  distanceKm?: number; // set when a reference point is chosen and the club has coordinates
}

/** Morning before 12:00, afternoon 12:00–16:59, evening 17:00 or later. */
export function timeOfDay(start: string): TimeOfDay {
  if (start < "12:00") return "morning"; // "HH:MM" strings compare correctly as text
  if (start < "17:00") return "afternoon";
  return "evening";
}

// Who each eligibility category admits. When the data cannot say a club
// would turn someone away, the club is shown and its label asks the user
// to check (members_only, not_stated).
const ADMITS: Record<EligibilityCategory, readonly StatusChoice[]> = {
  open: ["pr_or_protected", "refugee_claimant", "other_status"],
  priority_ircc: ["pr_or_protected", "refugee_claimant", "other_status"],
  ircc_eligible: ["pr_or_protected"],
  ircc_and_claimants: ["pr_or_protected", "refugee_claimant"],
  members_only: ["pr_or_protected", "refugee_claimant", "other_status"],
  not_stated: ["pr_or_protected", "refugee_claimant", "other_status"],
};

export function admitsStatus(category: EligibilityCategory, status: StatusChoice): boolean {
  return ADMITS[category].includes(status);
}

/** Straight-line distance in km between two points (haversine formula). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371; // Earth radius in km
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Days from `today` until `day`: 0 = today, 6 = six days from now. */
export function daysUntil(day: Day, today: Day): number {
  return (DAYS.indexOf(day) - DAYS.indexOf(today) + 7) % 7;
}

// Rule 5: keep the sessions that fit the day and time filters. A session with
// no day or no start time (irregular, "TBD") never matches a day/time filter.
function matchingSessions(club: Club, filters: Filters): Session[] {
  if (!filters.day && !filters.timeOfDay) return club.sessions;
  return club.sessions.filter((s) => {
    if (filters.day && s.day !== filters.day) return false;
    if (filters.timeOfDay && (!s.start || timeOfDay(s.start) !== filters.timeOfDay)) return false;
    return true;
  });
}

// Sort key for "next session": the soonest day from today, then the earliest
// start on that day. Clubs with no dated session sort last.
function nextSessionKey(sessions: Session[], today: Day): [number, string] {
  let best: [number, string] = [Infinity, "99:99"];
  for (const s of sessions) {
    if (!s.day) continue;
    const key: [number, string] = [daysUntil(s.day, today), s.start ?? "99:99"];
    if (key[0] < best[0] || (key[0] === best[0] && key[1] < best[1])) best = key;
  }
  return best;
}

function compareNextSession(a: ClubMatch, b: ClubMatch, today: Day): number {
  const [aDays, aStart] = nextSessionKey(a.sessions, today);
  const [bDays, bStart] = nextSessionKey(b.sessions, today);
  if (aDays !== bDays) return aDays - bDays;
  if (aStart !== bStart) return aStart < bStart ? -1 : 1;
  return a.club.organization.localeCompare(b.club.organization);
}

export function filterClubs(clubs: Club[], filters: Filters, today: Day): ClubMatch[] {
  const near = filters.near;
  const point = near && near.kind !== "online" ? near : undefined;
  const matches: ClubMatch[] = [];

  for (const club of clubs) {
    // Rule 1: clubs outside Toronto only when the user asks for them.
    if (club.outsideToronto && !filters.includeOutsideToronto) continue;
    // Rule 2: "Online" keeps virtual and hybrid clubs.
    if (near?.kind === "online" && club.format === "in_person") continue;
    // Rule 3: program type and women only ("More options").
    if (filters.programType && club.programType !== filters.programType) continue;
    if (filters.womenOnly && !club.audience.includes("women")) continue;
    // Rule 4: hide clubs whose eligibility does not admit the user's status.
    if (filters.status && !admitsStatus(club.eligibilityCategory, filters.status)) continue;
    // Rule 5: at least one session on the chosen day and time.
    const sessions = matchingSessions(club, filters);
    if (sessions.length === 0) continue;

    const located = point && club.lat !== undefined && club.lng !== undefined;
    matches.push({
      club,
      sessions,
      ...(located ? { distanceKm: distanceKm(point, { lat: club.lat!, lng: club.lng! }) } : {}),
    });
  }

  // Rule 6: sort. With a reference point: nearest first, then online and
  // unlocated clubs by next session. Without one: by next session.
  return matches.sort((a, b) => {
    if (point) {
      const aHas = a.distanceKm !== undefined;
      const bHas = b.distanceKm !== undefined;
      if (aHas && bHas && a.distanceKm !== b.distanceKm) return a.distanceKm! - b.distanceKm!;
      if (aHas !== bHas) return aHas ? -1 : 1;
    }
    return compareNextSession(a, b, today);
  });
}
