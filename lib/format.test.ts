// Tests for lib/format.ts, with fictional clubs and stations only.
import { describe, expect, it } from "vitest";
import { SOURCE, type Club, type Session } from "@/lib/club-schema";
import {
  eligibilityLabel,
  formatDate,
  formatDistance,
  formatSession,
  formatTime,
  pinLabel,
  placeLabel,
  sectionLabel,
  sessionChip,
  todayInToronto,
} from "@/lib/format";

function club(overrides: Partial<Club> = {}): Club {
  return {
    id: "maple-talk",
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
    scheduleOriginal: "Mondays 10:00 AM",
    sessions: [{ day: "mon", start: "10:00", frequency: "weekly" }],
    sourcePage: 4,
    source: SOURCE,
    lastVerified: "2026-11-30",
    ...overrides,
  };
}

const weekly = (day: Session["day"], start?: string, end?: string): Session => ({
  day,
  ...(start ? { start } : {}),
  ...(end ? { end } : {}),
  frequency: "weekly",
});

describe("formatTime", () => {
  it.each([
    ["09:30", "9:30 AM"],
    ["12:00", "12:00 PM"],
    ["00:30", "12:30 AM"],
    ["18:05", "6:05 PM"],
  ])("%s → %s", (input, expected) => {
    expect(formatTime(input)).toBe(expected);
  });
});

describe("formatSession", () => {
  it("shows day, start–end and time of day", () => {
    expect(formatSession(weekly("thu", "18:00", "19:30"))).toBe("Thursday, 6:00 PM – 7:30 PM (evening)");
  });

  it("shows only the start when there is no end", () => {
    expect(formatSession(weekly("wed", "13:00"))).toBe("Wednesday, 1:00 PM (afternoon)");
  });

  it("says 'Every other' for biweekly sessions", () => {
    expect(formatSession({ day: "fri", start: "12:00", frequency: "biweekly" })).toBe(
      "Every other Friday, 12:00 PM (afternoon)",
    );
  });

  it("handles a day with no time and an irregular session", () => {
    expect(formatSession(weekly("mon"))).toBe("Monday (time not listed)");
    expect(formatSession({ frequency: "irregular" })).toBe("Schedule varies – check with the organization");
  });
});

describe("sessionChip", () => {
  it("shows one session with the full day name", () => {
    expect(sessionChip([weekly("thu", "18:00")])).toBe("Thursday · 6:00 PM");
  });

  it("joins two days at the same time with &", () => {
    expect(sessionChip([weekly("mon", "17:00"), weekly("wed", "17:00")])).toBe("Mon & Wed · 5:00 PM");
  });

  it("lists three or more days at the same time with commas", () => {
    expect(sessionChip([weekly("mon", "09:00"), weekly("tue", "09:00"), weekly("thu", "09:00")])).toBe(
      "Mon, Tue, Thu · 9:00 AM",
    );
  });

  it("shows the first session and '+N more' when times differ", () => {
    expect(sessionChip([weekly("mon", "18:30"), weekly("wed", "17:00"), weekly("fri", "11:00")])).toBe(
      "Monday · 6:30 PM +2 more",
    );
  });

  it("says 'Schedule varies' when no session has a day", () => {
    expect(sessionChip([{ frequency: "irregular" }])).toBe("Schedule varies");
  });
});

describe("pinLabel", () => {
  it("uses a short day and the start time", () => {
    expect(pinLabel([weekly("thu", "18:00")])).toBe("Thu 6:00 PM");
    expect(pinLabel([{ day: "fri", start: "12:00", frequency: "biweekly" }])).toBe("Every other Fri 12:00 PM");
    expect(pinLabel([{ frequency: "irregular" }])).toBe("Schedule varies");
  });
});

describe("formatDistance", () => {
  it("uses one decimal under 10 km and whole km above", () => {
    expect(formatDistance(0.84)).toBe("0.8 km");
    expect(formatDistance(2.45)).toBe("2.5 km");
    expect(formatDistance(12.4)).toBe("12 km");
  });
});

describe("labels", () => {
  it("gives a short who-can-join label for each category", () => {
    expect(eligibilityLabel("open")).toBe("Open to all");
    expect(eligibilityLabel("ircc_eligible")).toBe("PR & refugees");
    expect(eligibilityLabel("not_stated")).toBe("Ask the organization");
  });

  it("names each section", () => {
    expect(sectionLabel("library")).toBe("Library");
    expect(sectionLabel("agency")).toBe("Agency");
    expect(sectionLabel("faith")).toBe("Faith-based");
  });
});

describe("placeLabel", () => {
  const stations = [
    { name: "Maple", lat: 43.65, lng: -79.4 },
    { name: "Birch", lat: 43.75, lng: -79.4 },
  ];

  it("says Online for virtual clubs", () => {
    expect(placeLabel(club({ format: "virtual" }), stations)).toBe("Online");
  });

  it("names the nearest station within 1.5 km", () => {
    expect(placeLabel(club({ address: "1 Example St, Toronto, ON", lat: 43.655, lng: -79.4 }), stations)).toBe(
      "Near Maple",
    );
  });

  it("uses the district from the address when no station is close", () => {
    // About 5 km from both stations.
    const far = { lat: 43.7, lng: -79.4 };
    expect(placeLabel(club({ address: "1 Example Rd, Scarborough, ON", ...far }), stations)).toBe("Scarborough");
    expect(placeLabel(club({ address: "1 Example Rd, North York, ON", ...far }), stations)).toBe("North York");
    expect(placeLabel(club({ address: "1 Example Rd, York, ON", ...far }), stations)).toBe("York");
    expect(placeLabel(club({ address: "1 Example Rd, Toronto, ON", ...far }), stations)).toBe("Toronto");
  });

  it("names the town for clubs outside Toronto", () => {
    expect(placeLabel(club({ outsideToronto: true, address: "1 Example Dr, Oakville, ON" }), stations)).toBe(
      "Outside Toronto · Oakville",
    );
    expect(placeLabel(club({ outsideToronto: true, address: "1 Example Ave E, ON L3T 1A7" }), stations)).toBe(
      "Outside Toronto",
    );
  });

  it("handles clubs with no address", () => {
    expect(placeLabel(club(), stations)).toBe("Place not listed");
    expect(placeLabel(club({ format: "hybrid" }), stations)).toBe("Online or in person");
  });
});

describe("formatDate", () => {
  it("writes the date in words without shifting the day", () => {
    expect(formatDate("2026-11-30")).toBe("November 30, 2026");
    expect(formatDate("2026-01-01")).toBe("January 1, 2026");
  });
});

describe("todayInToronto", () => {
  it("uses Toronto time, not UTC, near midnight", () => {
    // 03:00 UTC on Tuesday Dec 1 is still 10 PM on Monday Nov 30 in Toronto.
    expect(todayInToronto(new Date("2026-12-01T03:00:00Z"))).toBe("mon");
    // 06:00 UTC is 1 AM on Tuesday in Toronto.
    expect(todayInToronto(new Date("2026-12-01T06:00:00Z"))).toBe("tue");
  });
});
