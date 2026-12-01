// Tests for lib/clubs.ts. These read the real data files on purpose: they
// prove the files the app ships with are valid (no fictional data needed).
import { describe, expect, it } from "vitest";
import { StationListSchema, getClub, getClubs, getStations } from "@/lib/clubs";

describe("getClubs", () => {
  it("parses the real data/clubs.json", () => {
    expect(getClubs().length).toBeGreaterThan(0);
  });

  it("has a unique id for every club", () => {
    const ids = getClubs().map((club) => club.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("getClub", () => {
  it("returns a club by id", () => {
    const first = getClubs()[0];
    expect(getClub(first.id)).toBe(first);
  });

  it("returns undefined for an unknown id", () => {
    expect(getClub("no-such-club")).toBeUndefined();
  });
});

describe("getStations", () => {
  it("parses the real data/ttc-stations.json", () => {
    expect(getStations().length).toBeGreaterThan(0);
  });

  it("rejects duplicate station names", () => {
    const station = { name: "Maple Street", lat: 43.7, lng: -79.4 };
    expect(StationListSchema.safeParse([station, station]).success).toBe(false);
  });

  it("rejects a station far from Toronto", () => {
    expect(StationListSchema.safeParse([{ name: "Far Away", lat: 45.4, lng: -75.7 }]).success).toBe(false);
  });
});
