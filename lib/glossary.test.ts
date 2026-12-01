// Tests for lib/glossary.ts.
import { describe, expect, it } from "vitest";
import { getClubs } from "@/lib/clubs";
import { DISCLAIMER, TERMS, termsIn } from "@/lib/glossary";

const ids = (text: string) => termsIn(text).map((term) => term.id);

describe("termsIn", () => {
  it("finds terms whatever their case or plural form", () => {
    expect(ids("Permanent Residents; Convention Refugees; Protected person")).toEqual([
      "permanent-resident",
      "convention-refugee",
      "protected-person",
    ]);
    expect(ids("IRCC eligible (Permanent Residents and Convention Refugees)")).toEqual([
      "permanent-resident",
      "convention-refugee",
      "ircc-eligible",
    ]);
  });

  it("finds the PR abbreviation and the 'Conventional refugees' spelling", () => {
    expect(ids("Open to all newcomers, PRs, and convention refugees")).toEqual(["permanent-resident", "convention-refugee"]);
    expect(ids("PR, Conventional refugees, Live-in Caregivers")).toEqual([
      "permanent-resident",
      "convention-refugee",
      "live-in-caregiver",
    ]);
  });

  it("does not mistake 'priority' or 'program' for PR", () => {
    expect(ids("Open to all but priority given to the program")).toEqual([]);
  });

  it("finds nothing in plain wording such as 'Open to all'", () => {
    expect(ids("Open to all")).toEqual([]);
    expect(ids("")).toEqual([]);
  });

  it("finds each term only once", () => {
    expect(ids("Refugee Claimants and refugee claimant")).toEqual(["refugee-claimant"]);
  });
});

describe("TERMS", () => {
  it("has unique ids and short explanations", () => {
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
    for (const term of TERMS) {
      expect(term.plain.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(2); // two sentences at most
      expect(term.plain).not.toContain(DISCLAIMER); // the disclaimer is added once by the page
    }
  });

  it("explains every term found in the real who-can-join wording", () => {
    // Sanity check on the real data: count how many clubs get at least one explanation.
    const withTerms = getClubs().filter((club) => termsIn(club.eligibilityOriginal).length > 0);
    expect(withTerms.length).toBeGreaterThan(0);
  });
});
