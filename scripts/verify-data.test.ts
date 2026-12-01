// Tests for the check functions in scripts/verify-data.ts (fictional data only).
// Importing the file does not run main(), because it is not executed directly.
import { describe, expect, it } from "vitest";
import { SOURCE, type Club } from "@/lib/club-schema";
import {
  countBySection,
  countLibraryPartnerClubs,
  findDuplicateIds,
  findUnsourcedLinks,
  findWarnings,
  sampleClubs,
} from "@/scripts/verify-data";

// Builds a fictional club; `overrides` replaces any field.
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
    format: "virtual",
    outsideToronto: false,
    scheduleOriginal: "Mondays 10:00 AM-11:00 AM",
    sessions: [{ day: "mon", start: "10:00", end: "11:00", frequency: "weekly" }],
    sourcePage: 4,
    source: SOURCE,
    lastVerified: "2026-11-30",
    ...overrides,
  };
}

describe("countBySection", () => {
  it("counts clubs and sessions per table, next to the cover counts", () => {
    const twoSessions = [
      { day: "mon", frequency: "weekly" },
      { day: "wed", frequency: "weekly" },
    ] as Club["sessions"];
    const clubs = [
      club({ id: "a" }),
      club({ id: "b", sessions: twoSessions }),
      club({ id: "c", section: "library" }),
    ];
    expect(countBySection(clubs)).toEqual([
      { section: "agency", clubs: 2, sessions: 3, cover: 92 },
      { section: "library", clubs: 1, sessions: 1, cover: 39 },
      { section: "faith", clubs: 0, sessions: 0, cover: 50 },
    ]);
  });

  it("counts library clubs that have a partner", () => {
    const clubs = [
      club({ id: "a", section: "library", libraryPartner: "Maple Learning Centre" }),
      club({ id: "b", section: "library" }),
    ];
    expect(countLibraryPartnerClubs(clubs)).toBe(1);
  });
});

describe("findDuplicateIds", () => {
  it("returns each repeated id once", () => {
    const clubs = [club({ id: "a" }), club({ id: "b" }), club({ id: "a" }), club({ id: "a" })];
    expect(findDuplicateIds(clubs)).toEqual(["a"]);
  });

  it("returns nothing when all ids are unique", () => {
    expect(findDuplicateIds([club({ id: "a" }), club({ id: "b" })])).toEqual([]);
  });
});

describe("findUnsourcedLinks", () => {
  // A URL wrapped over two lines, as in the plain pdftotext output.
  const rawText = "Maple Learning Centre\nTalk Together\nhttps://maple.example.org/eve\nnts\nwww.oak.example.org\n";

  it("accepts a link that the PDF wraps over two lines", () => {
    const clubs = [club({ howToJoinUrl: "https://maple.example.org/events", linkSource: "netlip" })];
    expect(findUnsourcedLinks(clubs, rawText)).toEqual([]);
  });

  it("accepts a link the PDF writes without https:// or with a trailing slash difference", () => {
    const clubs = [club({ howToJoinUrl: "https://www.oak.example.org/", linkSource: "netlip" })];
    expect(findUnsourcedLinks(clubs, rawText)).toEqual([]);
  });

  it("accepts a link whose hyphen pdftotext dropped at a line break", () => {
    const clubs = [club({ howToJoinUrl: "https://pine.example.org/english-conversation/", linkSource: "netlip" })];
    expect(findUnsourcedLinks(clubs, "https://pine.example.org/englishconversation/\n")).toEqual([]);
  });

  it("flags a netlip link that is not in the PDF", () => {
    const clubs = [club({ id: "made-up", howToJoinUrl: "https://made-up.example.org", linkSource: "netlip" })];
    expect(findUnsourcedLinks(clubs, rawText)).toEqual([{ clubId: "made-up", url: "https://made-up.example.org" }]);
  });

  it("ignores links added from an official site", () => {
    const clubs = [
      club({ howToJoinUrl: "https://made-up.example.org", linkSource: "official_site", linkCheckedOn: "2026-11-30" }),
    ];
    expect(findUnsourcedLinks(clubs, rawText)).toEqual([]);
  });
});

describe("findWarnings", () => {
  it("warns about an in-person club with no address", () => {
    expect(findWarnings([club({ format: "in_person" })])).toEqual([
      { clubId: "maple-talk", message: "meets in person but has no address" },
    ]);
  });

  it("warns about an address with no coordinates", () => {
    const c = club({ format: "in_person", address: "1 Example St, Toronto, ON M5V 0A1" });
    expect(findWarnings([c]).map((w) => w.message)).toEqual(["has an address but no coordinates (run data:geocode)"]);
  });

  it("warns when outsideToronto disagrees with the address", () => {
    const c = club({ format: "in_person", address: "1 Example St, Oakville, ON L6K 3X9", lat: 43.4, lng: -79.7 });
    expect(findWarnings([c]).map((w) => w.message)).toEqual([
      "outsideToronto is false, but the address says otherwise",
    ]);
  });

  it("gives no warnings for a complete club", () => {
    const c = club({ format: "in_person", address: "1 Example St, Toronto, ON M5V 0A1", lat: 43.64, lng: -79.39 });
    expect(findWarnings([c])).toEqual([]);
  });
});

describe("sampleClubs", () => {
  const clubs = Array.from({ length: 30 }, (_, i) => club({ id: `club-${i}` }));

  it("returns the requested number of different clubs", () => {
    const sample = sampleClubs(clubs, 20, 7);
    expect(sample).toHaveLength(20);
    expect(new Set(sample.map((c) => c.id)).size).toBe(20);
  });

  it("returns the same sample for the same seed", () => {
    expect(sampleClubs(clubs, 20, 7)).toEqual(sampleClubs(clubs, 20, 7));
  });

  it("returns every club when there are fewer than requested", () => {
    expect(sampleClubs(clubs.slice(0, 5), 20, 7)).toHaveLength(5);
  });
});
