// Tests for lib/club-schema.ts. Vitest works like pytest:
// `describe` groups tests, `it` is one test, `expect(...)` is the assert.
// All sample data is fictional, as docs/prd.md asks.
import { describe, expect, it } from "vitest";
import { ClubSchema, SOURCE, isTorontoAddress, type Club } from "@/lib/club-schema";

// A valid fictional club; each test changes one thing and checks the result.
const validClub: Club = {
  id: "maple-learning-centre-talk-together",
  organization: "Maple Learning Centre",
  program: "Talk Together",
  section: "agency",
  alsoListedIn: [],
  programType: "conversation",
  eligibilityOriginal: "Open to all",
  eligibilityCategory: "open",
  audience: [],
  format: "in_person",
  address: "100 Example Street, Toronto, ON M5V 0A1",
  lat: 43.64,
  lng: -79.39,
  outsideToronto: false,
  scheduleOriginal: "Mondays and Wednesdays 5:00 PM - 7:00 PM",
  sessions: [
    { day: "mon", start: "17:00", end: "19:00", frequency: "weekly" },
    { day: "wed", start: "17:00", end: "19:00", frequency: "weekly" },
  ],
  howToJoinUrl: "https://example.org/talk-together",
  linkSource: "netlip",
  sourcePage: 4,
  source: SOURCE,
  lastVerified: "2026-11-30",
};

// Returns the paths of the fields that failed, e.g. ["sessions.0.end"].
function failingPaths(data: unknown): string[] {
  const result = ClubSchema.safeParse(data);
  if (result.success) return [];
  return result.error.issues.map((issue) => issue.path.join("."));
}

describe("ClubSchema", () => {
  it("accepts a valid club", () => {
    expect(ClubSchema.safeParse(validClub).success).toBe(true);
  });

  it("accepts an irregular session with no day or time", () => {
    const club = { ...validClub, sessions: [{ frequency: "irregular" }] };
    expect(failingPaths(club)).toEqual([]);
  });

  it("rejects any extra key, such as an email field", () => {
    const result = ClubSchema.safeParse({ ...validClub, email: "someone@example.org" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe("unrecognized_keys");
  });

  it("rejects a time that is not HH:MM in 24-hour format", () => {
    const club = { ...validClub, sessions: [{ day: "mon", start: "5:00 PM", frequency: "weekly" }] };
    expect(failingPaths(club)).toContain("sessions.0.start");
  });

  it("rejects an end time before the start time", () => {
    const club = { ...validClub, sessions: [{ day: "mon", start: "11:00", end: "10:00", frequency: "weekly" }] };
    expect(failingPaths(club)).toContain("sessions.0.end");
  });

  it("rejects a session with no day unless it is irregular", () => {
    const club = { ...validClub, sessions: [{ frequency: "weekly" }] };
    expect(failingPaths(club)).toContain("sessions.0.frequency");
  });

  it("rejects a club with no sessions", () => {
    expect(failingPaths({ ...validClub, sessions: [] })).toContain("sessions");
  });

  it("requires linkCheckedOn for a link added from an official site", () => {
    const club = { ...validClub, linkSource: "official_site" };
    expect(failingPaths(club)).toContain("linkCheckedOn");
    expect(failingPaths({ ...club, linkCheckedOn: "2026-11-30" })).toEqual([]);
  });

  it("requires linkSource when there is a link", () => {
    // A copy of the club with linkSource removed (like `del d["key"]` in Python).
    const club: Partial<Club> = { ...validClub };
    delete club.linkSource;
    expect(failingPaths(club)).toContain("linkSource");
  });

  it("rejects libraryPartner on an agency club", () => {
    expect(failingPaths({ ...validClub, libraryPartner: "Maple Learning Centre" })).toContain("libraryPartner");
  });

  it("allows libraryPartner on a library club", () => {
    const club = { ...validClub, section: "library", libraryPartner: "Maple Learning Centre" };
    expect(failingPaths(club)).toEqual([]);
  });

  it("rejects alsoListedIn that repeats the club's own section", () => {
    expect(failingPaths({ ...validClub, alsoListedIn: ["agency"] })).toContain("alsoListedIn");
  });

  it("rejects lat without lng", () => {
    const club: Partial<Club> = { ...validClub };
    delete club.lng;
    expect(failingPaths(club)).toContain("lat");
  });

  it("rejects an id that is not kebab-case", () => {
    expect(failingPaths({ ...validClub, id: "Maple Club" })).toContain("id");
  });

  it("rejects a page outside the PDF tables (4-39)", () => {
    expect(failingPaths({ ...validClub, sourcePage: 41 })).toContain("sourcePage");
  });
});

describe("isTorontoAddress", () => {
  it("is true for Toronto postal codes (starting with M)", () => {
    expect(isTorontoAddress("45 Overlea Blvd, Unit 200, Toronto, ON M4H 1C3")).toBe(true);
    expect(isTorontoAddress("5120 Yonge St, North York, ON M2N 5N9")).toBe(true);
  });

  it("is false for places outside Toronto", () => {
    expect(isTorontoAddress("690 Dorval Dr., Suite 100, Oakville, ON L6K3X9")).toBe(false);
    expect(isTorontoAddress("8 Aubrey Ave Richmond Hill, ON L4E 1A5")).toBe(false);
    expect(isTorontoAddress("300 Steeles Ave E, Thornhill, ON L3T 1A7")).toBe(false);
    expect(isTorontoAddress("910 Goderich St, Port Elgin, ON N0H 2C3")).toBe(false);
  });

  it("uses the city name when there is no postal code", () => {
    expect(isTorontoAddress("12 Example Road, Scarborough, ON")).toBe(true);
    expect(isTorontoAddress("Fairview Mall, Markham")).toBe(false);
  });

  it("is undefined when the address names no city or postal code", () => {
    expect(isTorontoAddress("Bloor-Gladstone Library")).toBeUndefined();
  });
});
