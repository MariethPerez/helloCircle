// Tests for lib/stations.ts.
import { describe, expect, it } from "vitest";
import { getStations } from "@/lib/clubs";
import { MAX_STATION_SUGGESTIONS, matchStations } from "@/lib/stations";

const names = (text: string) => matchStations(getStations(), text).map((s) => s.name);

describe("matchStations", () => {
  it("finds stations by part of the name, ignoring case", () => {
    expect(names("christie")).toEqual(["Christie"]);
    expect(names("BLOOR")).toContain("Bloor-Yonge");
  });

  it("returns nothing for empty text or no match", () => {
    expect(names("   ")).toEqual([]);
    expect(names("zzz")).toEqual([]);
  });

  it("returns at most six suggestions", () => {
    expect(matchStations(getStations(), "e").length).toBe(MAX_STATION_SUGGESTIONS);
  });
});
