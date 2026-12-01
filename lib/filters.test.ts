// Tests for lib/filters.ts, with fictional clubs only.
import { describe, expect, it } from "vitest";
import { SOURCE, type Club } from "@/lib/club-schema";
import {
  DEFAULT_FILTERS,
  admitsStatus,
  daysUntil,
  distanceKm,
  filterClubs,
  timeOfDay,
  type EligibilityCategory,
  type Filters,
  type StatusChoice,
} from "@/lib/filters";

// Builds a fictional club; `overrides` replaces any field.
function club(id: string, overrides: Partial<Club> = {}): Club {
  return {
    id,
    organization: "Maple Learning Centre",
    program: "Talk Together",
    section: "agency",
    alsoListedIn: [],
    programType: "conversation",
    eligibilityOriginal: "Open to all",
    eligibilityCategory: "open",
    audience: [],
    format: "in_person",
    outsideToronto: false,
    scheduleOriginal: "Mondays 10:00 AM-11:00 AM",
    sessions: [{ day: "mon", start: "10:00", end: "11:00", frequency: "weekly" }],
    sourcePage: 4,
    source: SOURCE,
    lastVerified: "2026-11-30",
    ...overrides,
  };
}

// Runs filterClubs with the defaults plus `filters`, and returns the ids in order.
function ids(clubs: Club[], filters: Partial<Filters> = {}, today: Club["sessions"][number]["day"] = "mon"): string[] {
  return filterClubs(clubs, { ...DEFAULT_FILTERS, ...filters }, today!).map((m) => m.club.id);
}

describe("timeOfDay", () => {
  it.each([
    ["00:00", "morning"],
    ["11:59", "morning"],
    ["12:00", "afternoon"],
    ["16:59", "afternoon"],
    ["17:00", "evening"],
    ["21:00", "evening"],
  ] as const)("%s is %s", (start, expected) => {
    expect(timeOfDay(start)).toBe(expected);
  });
});

describe("admitsStatus", () => {
  // The table from the design, written out cell by cell.
  const table: [EligibilityCategory, StatusChoice, boolean][] = [
    ["open", "pr_or_protected", true],
    ["open", "refugee_claimant", true],
    ["open", "other_status", true],
    ["priority_ircc", "pr_or_protected", true],
    ["priority_ircc", "refugee_claimant", true],
    ["priority_ircc", "other_status", true],
    ["ircc_eligible", "pr_or_protected", true],
    ["ircc_eligible", "refugee_claimant", false],
    ["ircc_eligible", "other_status", false],
    ["ircc_and_claimants", "pr_or_protected", true],
    ["ircc_and_claimants", "refugee_claimant", true],
    ["ircc_and_claimants", "other_status", false],
    ["members_only", "pr_or_protected", true],
    ["members_only", "refugee_claimant", true],
    ["members_only", "other_status", true],
    ["not_stated", "pr_or_protected", true],
    ["not_stated", "refugee_claimant", true],
    ["not_stated", "other_status", true],
  ];
  it.each(table)("%s admits %s: %s", (category, status, expected) => {
    expect(admitsStatus(category, status)).toBe(expected);
  });
});

describe("distanceKm", () => {
  it("measures a known distance (about 111 km per degree of latitude)", () => {
    expect(distanceKm({ lat: 43, lng: -79.4 }, { lat: 44, lng: -79.4 })).toBeCloseTo(111.2, 0);
  });

  it("is 0 for the same point", () => {
    expect(distanceKm({ lat: 43.65, lng: -79.38 }, { lat: 43.65, lng: -79.38 })).toBe(0);
  });
});

describe("daysUntil", () => {
  it("is 0 for today and counts forward", () => {
    expect(daysUntil("mon", "mon")).toBe(0);
    expect(daysUntil("wed", "mon")).toBe(2);
  });

  it("wraps from Sunday to Monday", () => {
    expect(daysUntil("mon", "sun")).toBe(1);
    expect(daysUntil("sat", "sun")).toBe(6);
  });
});

describe("filterClubs rules", () => {
  it("hides clubs outside Toronto unless asked", () => {
    const clubs = [club("toronto"), club("oakville", { outsideToronto: true })];
    expect(ids(clubs)).toEqual(["toronto"]);
    expect(ids(clubs, { includeOutsideToronto: true }).sort()).toEqual(["oakville", "toronto"]);
  });

  it("keeps virtual and hybrid clubs for Online", () => {
    const clubs = [club("in-person"), club("virtual", { format: "virtual" }), club("hybrid", { format: "hybrid" })];
    expect(ids(clubs, { near: { kind: "online" } }).sort()).toEqual(["hybrid", "virtual"]);
  });

  it("filters by program type", () => {
    const clubs = [club("talk"), club("class", { programType: "esl_class" })];
    expect(ids(clubs, { programType: "esl_class" })).toEqual(["class"]);
  });

  it("keeps only women's clubs when womenOnly is on", () => {
    const clubs = [club("all"), club("women", { audience: ["women"] })];
    expect(ids(clubs, { womenOnly: true })).toEqual(["women"]);
  });

  it("hides clubs that do not admit the user's status", () => {
    const clubs = [club("open"), club("pr-only", { eligibilityCategory: "ircc_eligible" })];
    expect(ids(clubs, { status: "refugee_claimant" })).toEqual(["open"]);
    expect(ids(clubs, { status: "pr_or_protected" }).sort()).toEqual(["open", "pr-only"]);
  });

  it("keeps clubs with a session on the chosen day, returning only matching sessions", () => {
    const monWed = club("mon-wed", {
      sessions: [
        { day: "mon", start: "10:00", frequency: "weekly" },
        { day: "wed", start: "18:00", frequency: "weekly" },
      ],
    });
    const result = filterClubs([monWed, club("mon-only")], { ...DEFAULT_FILTERS, day: "wed" }, "mon");
    expect(result.map((m) => m.club.id)).toEqual(["mon-wed"]);
    expect(result[0].sessions).toEqual([{ day: "wed", start: "18:00", frequency: "weekly" }]);
  });

  it("checks day and time of day on the same session", () => {
    // Morning on Monday and evening on Wednesday: "Monday evening" must not match.
    const c = club("split", {
      sessions: [
        { day: "mon", start: "10:00", frequency: "weekly" },
        { day: "wed", start: "18:00", frequency: "weekly" },
      ],
    });
    expect(ids([c], { day: "mon", timeOfDay: "evening" })).toEqual([]);
    expect(ids([c], { day: "wed", timeOfDay: "evening" })).toEqual(["split"]);
  });

  it("never matches irregular sessions to a day or time filter", () => {
    const irregular = club("tbd", { sessions: [{ frequency: "irregular" }] });
    expect(ids([irregular])).toEqual(["tbd"]);
    expect(ids([irregular], { day: "mon" })).toEqual([]);
    expect(ids([irregular], { timeOfDay: "morning" })).toEqual([]);
  });

  it("does not match a time filter when the session has no start time", () => {
    const noStart = club("no-start", { sessions: [{ day: "mon", frequency: "weekly" }] });
    expect(ids([noStart], { day: "mon" })).toEqual(["no-start"]);
    expect(ids([noStart], { timeOfDay: "morning" })).toEqual([]);
  });
});

describe("filterClubs sorting", () => {
  it("sorts by next session day from today, then start time, then organization", () => {
    const clubs = [
      club("wed", { sessions: [{ day: "wed", start: "10:00", frequency: "weekly" }] }),
      club("mon-late", { sessions: [{ day: "mon", start: "18:00", frequency: "weekly" }] }),
      club("mon-early-b", { organization: "Birch", sessions: [{ day: "mon", start: "09:00", frequency: "weekly" }] }),
      club("mon-early-a", { organization: "Aspen", sessions: [{ day: "mon", start: "09:00", frequency: "weekly" }] }),
      club("tbd", { sessions: [{ frequency: "irregular" }] }),
    ];
    expect(ids(clubs, {}, "mon")).toEqual(["mon-early-a", "mon-early-b", "mon-late", "wed", "tbd"]);
    // From Thursday, Monday is 4 days away and Wednesday 6.
    expect(ids(clubs, {}, "thu")).toEqual(["mon-early-a", "mon-early-b", "mon-late", "wed", "tbd"]);
    // From Tuesday, Wednesday comes first.
    expect(ids(clubs, {}, "tue")[0]).toBe("wed");
  });

  it("sorts by distance from a reference point, with online and unlocated clubs last", () => {
    const here = { kind: "station" as const, label: "Maple", lat: 43.65, lng: -79.4 };
    const clubs = [
      club("far", { lat: 43.75, lng: -79.4 }),
      // Online and unlocated clubs go after located ones, ordered by next session
      // (Tuesday here, so the Monday no-coords club comes first).
      club("online", { format: "virtual", sessions: [{ day: "tue", start: "10:00", frequency: "weekly" }] }),
      club("near", { lat: 43.66, lng: -79.4 }),
      club("no-coords"),
    ];
    const result = filterClubs(clubs, { ...DEFAULT_FILTERS, near: here }, "mon");
    expect(result.map((m) => m.club.id)).toEqual(["near", "far", "no-coords", "online"]);
    expect(result[0].distanceKm).toBeCloseTo(1.1, 1);
    expect(result[2].distanceKm).toBeUndefined();
  });
});
