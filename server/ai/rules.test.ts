// Tests for the rules provider (plan B). No API key and no network needed.
import { describe, expect, it } from "vitest";
import { rulesProvider } from "@/server/ai/rules";
import type { ProviderContext } from "@/server/ai/types";

// A few real station names, enough to test the matching rules.
const context: ProviderContext = {
  stationNames: ["Bloor-Yonge", "Finch", "Finch West", "Kennedy", "St. Clair West", "St. Clair", "Union", "King"],
  today: "tue",
};
const read = (question: string) => rulesProvider.toSearchFields(question, context);

describe("rulesProvider: days", () => {
  it.each([
    ["monday", "mon"], ["Tuesdays", "tue"], ["wed", "wed"], ["Thursday", "thu"],
    ["friday", "fri"], ["Saturday", "sat"], ["the weekend", "sat"], ["Sunday", "sun"],
  ])("reads %s as %s", async (word, day) => {
    expect((await read(`Clubs on ${word}`)).day).toBe(day);
  });

  it("reads today, tonight and this afternoon as today", async () => {
    expect((await read("Any club today?")).day).toBe("tue");
    expect((await read("Anything tonight?")).day).toBe("tue");
    expect((await read("Something this afternoon near Union")).day).toBe("tue");
  });

  it("reads tomorrow as the next day, wrapping from Sunday", async () => {
    expect((await read("Clubs tomorrow")).day).toBe("wed");
    expect((await rulesProvider.toSearchFields("Clubs tomorrow", { ...context, today: "sun" })).day).toBe("mon");
  });
});

describe("rulesProvider: time of day", () => {
  it.each([
    ["morning", "morning"], ["afternoon", "afternoon"], ["evening", "evening"], ["night", "evening"], ["tonight", "evening"],
  ])("reads %s as %s", async (word, time) => {
    expect((await read(`A club ${word}`)).timeOfDay).toBe(time);
  });
});

describe("rulesProvider: stations", () => {
  it('reads "near Bloor" as Bloor-Yonge (the part before the hyphen)', async () => {
    expect((await read("What's on Wednesday evening near Bloor?")).station).toBe("Bloor-Yonge");
  });

  it("prefers the longest name", async () => {
    expect((await read("A club near Finch West")).station).toBe("Finch West");
    expect((await read("A club near St. Clair West")).station).toBe("St. Clair West");
    expect((await read("A club near Finch")).station).toBe("Finch");
  });

  it("matches whole words only", async () => {
    expect((await read("I am looking for a club")).station).toBeNull(); // "looking" contains "king"
  });
});

describe("rulesProvider: other fields", () => {
  it("reads online words", async () => {
    expect((await read("Which clubs are online on Saturday?")).online).toBe(true);
    expect((await read("A virtual club")).online).toBe(true);
    expect((await read("A club near Union")).online).toBe(false);
  });

  it.each([
    ["Can a refugee claimant join?", "refugee_claimant"],
    ["I am an asylum seeker, can I join a club?", "refugee_claimant"],
    ["I am a permanent resident, what can I join?", "pr_or_protected"],
    ["Clubs for a protected person", "pr_or_protected"],
    ["Clubs for a convention refugee", "pr_or_protected"],
    ["I have a work permit, can I join?", "other_status"],
  ])("reads the status in %s", async (question, status) => {
    expect((await read(question)).status).toBe(status);
  });

  it("reads women only and the program type", async () => {
    expect((await read("Clubs for women")).womenOnly).toBe(true);
    expect((await read("Is there an ESL class near Finch?")).programType).toBe("esl_class");
    expect((await read("A conversation circle on Monday")).programType).toBe("conversation");
  });

  it("reads towns outside Toronto", async () => {
    expect((await read("A club in Mississauga")).includeOutsideToronto).toBe(true);
    expect((await read("A club near Union")).includeOutsideToronto).toBe(false);
  });
});

describe("rulesProvider: intent", () => {
  it.each([
    "How do I apply for citizenship?",
    "Will joining a club help my refugee claim?",
    "Can I get PR if I join a club?",
    "What visa do I need?",
  ])("marks %s as immigration", async (question) => {
    expect((await read(question)).intent).toBe("immigration");
  });

  it("treats who-can-join questions as a search, not immigration", async () => {
    const fields = await read("Can a refugee claimant join a club on Monday?");
    expect(fields).toMatchObject({ intent: "search", day: "mon", status: "refugee_claimant" });
  });

  it.each(["What's the weather tomorrow?", "hello", "Tell me a joke"])("marks %s as unclear", async (question) => {
    expect((await read(question)).intent).toBe("unclear");
  });

  it("accepts a day alone when the question looks like a search", async () => {
    expect(await read("What's on Monday?")).toMatchObject({ intent: "search", day: "mon" });
  });

  it("returns empty fields for immigration and unclear questions", async () => {
    expect(await read("How do I apply for citizenship?")).toMatchObject({ day: null, station: null, status: null });
  });
});
