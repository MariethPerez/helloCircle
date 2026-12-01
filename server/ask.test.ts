// Tests for server/ask.ts, with fictional clubs, fictional stations and fake
// providers. No API key and no network needed.
import { afterEach, describe, expect, it, vi } from "vitest";
import { SOURCE, type Club } from "@/lib/club-schema";
import type { Station } from "@/lib/clubs";
import { DEFAULT_FILTERS } from "@/lib/filters";
import { rulesProvider } from "@/server/ai/rules";
import { EMPTY_FIELDS, type AiProvider, type SearchFields } from "@/server/ai/types";
import { answerQuestion, answerSentence, describeFilters, findWithRelaxing, toFilters, type AskDeps } from "@/server/ask";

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

const stations: Station[] = [
  { name: "Maple", lat: 43.7, lng: -79.4 },
  { name: "Oak-Pine", lat: 43.65, lng: -79.38 },
];

const clubs: Club[] = [
  club("mon-morning", { lat: 43.7, lng: -79.4 }),
  club("wed-evening", { sessions: [{ day: "wed", start: "18:00", end: "19:00", frequency: "weekly" }], lat: 43.65, lng: -79.38 }),
  club("ircc-only", {
    eligibilityCategory: "ircc_eligible",
    sessions: [{ day: "thu", start: "18:00", end: "19:00", frequency: "weekly" }],
  }),
  club("online-fri", { format: "virtual", sessions: [{ day: "fri", start: "13:00", end: "14:00", frequency: "weekly" }] }),
];

/** A fake provider that always returns these fields. */
function fixed(fields: Partial<SearchFields>, name: AiProvider["name"] = "anthropic"): AiProvider {
  return { name, toSearchFields: async () => ({ ...EMPTY_FIELDS, ...fields }) };
}

function deps(provider: AiProvider, extra: Partial<AskDeps> = {}): AskDeps {
  return { provider, fallback: rulesProvider, clubs, stations, today: "mon", ...extra };
}

describe("toFilters", () => {
  it("resolves a known station to a reference point, ignoring case", () => {
    expect(toFilters({ ...EMPTY_FIELDS, station: "oak-pine" }, stations).near).toEqual({
      kind: "station",
      label: "Oak-Pine",
      lat: 43.65,
      lng: -79.38,
    });
  });

  it("drops an unknown station (Req 2.4)", () => {
    expect(toFilters({ ...EMPTY_FIELDS, station: "Atlantis" }, stations).near).toBeUndefined();
  });

  it("lets online win over a station", () => {
    expect(toFilters({ ...EMPTY_FIELDS, station: "Maple", online: true }, stations).near).toEqual({ kind: "online" });
  });

  it("copies the other fields and leaves out nulls", () => {
    const filters = toFilters({ ...EMPTY_FIELDS, day: "wed", status: "refugee_claimant", womenOnly: true }, stations);
    expect(filters).toEqual({ ...DEFAULT_FILTERS, day: "wed", status: "refugee_claimant", womenOnly: true });
  });
});

describe("findWithRelaxing", () => {
  it("does not relax when something matches", () => {
    const result = findWithRelaxing(clubs, { ...DEFAULT_FILTERS, day: "wed", timeOfDay: "evening" }, "mon");
    expect(result.relaxed).toEqual([]);
    expect(result.matches.map((m) => m.club.id)).toEqual(["wed-evening"]);
  });

  it("drops the time of day first", () => {
    const result = findWithRelaxing(clubs, { ...DEFAULT_FILTERS, day: "wed", timeOfDay: "morning" }, "mon");
    expect(result.relaxed).toEqual(["timeOfDay"]);
    expect(result.matches.map((m) => m.club.id)).toEqual(["wed-evening"]);
  });

  it("then drops the day", () => {
    const result = findWithRelaxing(clubs, { ...DEFAULT_FILTERS, day: "sun", timeOfDay: "afternoon" }, "mon");
    expect(result.relaxed).toEqual(["timeOfDay", "day"]);
    expect(result.matches.length).toBeGreaterThan(0);
  });

  it("then drops online", () => {
    const result = findWithRelaxing(clubs, { ...DEFAULT_FILTERS, day: "mon", near: { kind: "online" } }, "mon");
    expect(result.relaxed).toEqual(["day"]);
    expect(result.matches.map((m) => m.club.id)).toEqual(["online-fri"]);
    const none = findWithRelaxing([clubs[0]], { ...DEFAULT_FILTERS, near: { kind: "online" } }, "mon");
    expect(none.relaxed).toEqual(["near"]);
    expect(none.matches.map((m) => m.club.id)).toEqual(["mon-morning"]);
  });

  it("never drops the status", () => {
    // Only the IRCC-only club meets on Thursday; a refugee claimant cannot join it.
    const result = findWithRelaxing([clubs[2]], { ...DEFAULT_FILTERS, day: "thu", status: "refugee_claimant" }, "mon");
    expect(result.matches).toEqual([]);
    expect(result.relaxed).toEqual(["day"]);
  });
});

describe("describeFilters and answerSentence", () => {
  it("describes the filters in plain words", () => {
    const chips = describeFilters({
      ...DEFAULT_FILTERS,
      day: "wed",
      timeOfDay: "evening",
      near: { kind: "station", label: "Maple", lat: 0, lng: 0 },
      status: "refugee_claimant",
      womenOnly: true,
    });
    expect(chips).toEqual(["Wednesday", "Evening", "Near Maple", "Refugee claimant", "Women only"]);
  });

  it("writes exact results", () => {
    expect(answerSentence(3, ["Wednesday", "Evening"], [])).toBe("3 clubs found for Wednesday · Evening.");
    expect(answerSentence(1, [], [])).toBe("1 club found.");
  });

  it("writes close options and what was dropped (Req 3.2)", () => {
    expect(answerSentence(2, ["Sunday", "Evening"], ["timeOfDay", "day"])).toBe(
      "No clubs found for Sunday · Evening. Here are 2 close options without the time of day and the day.",
    );
    expect(answerSentence(0, ["Thursday", "Refugee claimant"], ["day"])).toBe(
      "No clubs found for Thursday · Refugee claimant, even without the day.",
    );
  });
});

describe("answerQuestion", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns real clubs from the input with their place label", async () => {
    const answer = await answerQuestion("anything", deps(fixed({ day: "wed", station: "Oak-Pine" })));
    expect(answer.kind).toBe("results");
    if (answer.kind !== "results") return;
    expect(answer.provider).toBe("anthropic");
    expect(answer.chips).toEqual(["Wednesday", "Near Oak-Pine"]);
    expect(answer.matches.map((m) => m.club.id)).toEqual(["wed-evening"]);
    expect(answer.matches[0].placeLabel).toBe("Near Oak-Pine");
    expect(answer.matches.every((m) => clubs.includes(m.club))).toBe(true);
  });

  it("passes immigration and unclear answers through", async () => {
    expect(await answerQuestion("q", deps(fixed({ intent: "immigration" })))).toEqual({ kind: "immigration", provider: "anthropic" });
    expect(await answerQuestion("q", deps(fixed({ intent: "unclear" })))).toEqual({ kind: "unclear", provider: "anthropic" });
  });

  it("falls back to the rules provider when the provider throws, without logging the question", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failing: AiProvider = { name: "anthropic", toSearchFields: async () => { throw new TypeError("network down"); } };
    const answer = await answerQuestion("Clubs on Wednesday secret-words", deps(failing));
    expect(answer.provider).toBe("rules");
    expect(answer.kind === "results" && answer.matches.map((m) => m.club.id)).toEqual(["wed-evening"]);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0][0])).not.toContain("secret-words");
  });

  it("falls back when the provider returns values outside the fixed lists", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const bad: AiProvider = {
      name: "anthropic",
      toSearchFields: async () => ({ ...EMPTY_FIELDS, day: "someday" }) as unknown as SearchFields,
    };
    expect((await answerQuestion("Clubs on Monday", deps(bad))).provider).toBe("rules");
  });

  it("falls back when the provider never answers (timeout)", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const silent: AiProvider = { name: "anthropic", toSearchFields: () => new Promise(() => {}) };
    const pending = answerQuestion("Clubs on Monday", deps(silent, { timeoutMs: 10_000 }));
    await vi.advanceTimersByTimeAsync(10_000);
    const answer = await pending;
    expect(answer.provider).toBe("rules");
    expect(answer.kind === "results" && answer.matches.map((m) => m.club.id)).toEqual(["mon-morning"]);
  });
});
