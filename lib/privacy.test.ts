// Tests for lib/privacy.ts, with fictional data only.
import { describe, expect, it } from "vitest";
import { SOURCE, type Club } from "@/lib/club-schema";
import { findPrivacyLeaks } from "@/lib/privacy";

const cleanClub: Club = {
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
  address: "3227 Example Ave E, Unit 135, Toronto, ON M1J 3M5",
  outsideToronto: false,
  scheduleOriginal: "Mondays 10:00 AM-12:00 PM, September to June",
  sessions: [{ day: "mon", start: "10:00", end: "12:00", frequency: "weekly" }],
  howToJoinUrl: "https://forms.example.org/ResponsePage.aspx?id=4162441234567890",
  linkSource: "netlip",
  sourcePage: 4,
  source: SOURCE,
  lastVerified: "2026-11-30",
};

// Puts `text` in the notes field and returns what the scanner found.
function scanNotes(text: string) {
  return findPrivacyLeaks([{ ...cleanClub, notes: text }]).map((hit) => [hit.kind, hit.text]);
}

describe("findPrivacyLeaks", () => {
  it("finds nothing in a clean club (address, times and a long-number URL are fine)", () => {
    expect(findPrivacyLeaks([cleanClub])).toEqual([]);
  });

  it.each([
    "416-921-1800",
    "(647) 296-0147",
    "416- 682-2505",
    "1-519-613-8829",
    "416.555.0100",
  ])("finds the phone number %s", (phone) => {
    expect(scanNotes(`Call ${phone} to register`)).toContainEqual(["phone", phone]);
  });

  it.each(["Ext 425", "ext. 228", "Ext: 1249"])("finds the extension %s", (ext) => {
    expect(scanNotes(`Main line ${ext}`)).toContainEqual(["phone", ext]);
  });

  it("finds an email address", () => {
    expect(scanNotes("Write to someone@example.org first")).toEqual([["email", "someone@example.org"]]);
  });

  it("reports the club id and the field path", () => {
    const club = { ...cleanClub, sessions: [{ ...cleanClub.sessions[0] }], eligibilityOriginal: "Ask hello@example.org" };
    expect(findPrivacyLeaks([club])).toEqual([
      { clubId: cleanClub.id, field: "eligibilityOriginal", kind: "email", text: "hello@example.org" },
    ]);
  });

  it("checks only for emails in howToJoinUrl", () => {
    const withMailto = { ...cleanClub, howToJoinUrl: "mailto:someone@example.org" };
    expect(findPrivacyLeaks([withMailto]).map((hit) => hit.kind)).toEqual(["email"]);
  });
});
