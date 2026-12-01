// Finds email addresses and phone numbers in club records.
// docs/decisions.md: the data must hold no emails and no phone numbers at all.
// The verify script fails when this returns anything.
import type { Club } from "@/lib/club-schema";

export type PrivacyHit = {
  clubId: string;
  field: string; // path to the value, e.g. "notes" or "sessions.0.day"
  kind: "email" | "phone";
  text: string; // the matched text, so it can be found and removed
};

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

// Phone formats seen in the PDF: 416-921-1800, (647) 296-0147,
// 416- 682-2505, 1-519-613-8829, 416.555.0100, and "Ext 425" / "ext. 228".
const PHONE = /(?:\b1[\s.-]*)?(?:\(\d{3}\)|\b\d{3})[\s.-]*\d{3}[\s.-]*\d{4}\b/g;
const EXTENSION = /\bext\.?\s*:?\s*\d+/gi;

// Registration URLs can contain long digit strings that look like phone
// numbers, so this field is only checked for emails (e.g. a "mailto:" link).
const EMAIL_ONLY_FIELDS = new Set(["howToJoinUrl"]);

type Match = Pick<PrivacyHit, "kind" | "text">; // just the "kind" and "text" fields

function scanText(text: string, kinds: { email: boolean; phone: boolean }): Match[] {
  const found: Match[] = [];
  if (kinds.email) {
    for (const m of text.matchAll(EMAIL)) found.push({ kind: "email", text: m[0] });
  }
  if (kinds.phone) {
    for (const m of text.matchAll(PHONE)) found.push({ kind: "phone", text: m[0] });
    for (const m of text.matchAll(EXTENSION)) found.push({ kind: "phone", text: m[0] });
  }
  return found;
}

// Walks every value in a record (including nested arrays and objects) and
// calls `visit` for each string, with its path. Like a recursive dict walk in Python.
function walkStrings(value: unknown, path: string[], visit: (path: string[], text: string) => void): void {
  if (typeof value === "string") {
    visit(path, value);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => walkStrings(item, [...path, String(i)], visit));
  } else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) walkStrings(item, [...path, key], visit);
  }
}

/** Returns every email or phone number found in the clubs; [] means clean. */
export function findPrivacyLeaks(clubs: Club[]): PrivacyHit[] {
  const hits: PrivacyHit[] = [];
  for (const club of clubs) {
    walkStrings(club, [], (path, text) => {
      const emailOnly = EMAIL_ONLY_FIELDS.has(path[0]);
      for (const hit of scanText(text, { email: true, phone: !emailOnly })) {
        hits.push({ clubId: club.id, field: path.join("."), ...hit });
      }
    });
  }
  return hits;
}
