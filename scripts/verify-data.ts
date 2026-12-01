// Checks data/clubs.json before the app uses it.
//
//   npm run data:verify                 # check the real data
//   npm run data:verify -- --seed 7     # same 20-club sample every time
//   npx tsx scripts/verify-data.ts --file other.json --raw other.txt
//
// Exit code 1 = errors (invalid record, duplicate id, email or phone found,
// a "netlip" link that is not in the PDF). Exit code 0 = pass; warnings
// (count differences, missing addresses or coordinates) do not fail it.
//
// The check functions are exported so scripts/verify-data.test.ts can test
// them without reading files. main() only runs when this file is executed
// directly, like Python's `if __name__ == "__main__":`.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { ClubListSchema, SECTIONS, isTorontoAddress, type Club, type Section } from "@/lib/club-schema";
import { findPrivacyLeaks } from "@/lib/privacy";

// Cover counts printed on page 2 of the PDF. They seem to count schedules,
// so they are compared with session counts and differences are only warnings.
export const COVER_COUNTS: Record<Section, number> = { agency: 92, library: 39, faith: 50 };
export const COVER_PARTNERSHIP_COUNT = 15;

export type SectionCount = { section: Section; clubs: number; sessions: number; cover: number };

export function countBySection(clubs: Club[]): SectionCount[] {
  return SECTIONS.map((section) => {
    const inSection = clubs.filter((c) => c.section === section);
    return {
      section,
      clubs: inSection.length,
      sessions: inSection.reduce((sum, c) => sum + c.sessions.length, 0),
      cover: COVER_COUNTS[section],
    };
  });
}

export function countLibraryPartnerClubs(clubs: Club[]): number {
  return clubs.filter((c) => c.libraryPartner).length;
}

export function findDuplicateIds(clubs: Club[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { id } of clubs) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

// "https://www.example.org/page/" -> "www.example.org/page", so a link
// written without "https://" in the PDF still matches. Hyphens are removed
// too: plain pdftotext drops the hyphen when a URL breaks after one
// ("english-" + "conversation" becomes "englishconversation").
function normalizeUrl(url: string): string {
  return url
    .replace(/\s+/g, "")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .replace(/-/g, "")
    .toLowerCase();
}

/**
 * Links marked as coming from the PDF must really be in it. The PDF wraps long
 * URLs over several lines, so all whitespace is removed before comparing.
 * `rawPlainText` is the plain (non-layout) pdftotext output, where each table
 * cell stays together.
 */
export function findUnsourcedLinks(clubs: Club[], rawPlainText: string): { clubId: string; url: string }[] {
  const haystack = rawPlainText.replace(/\s+/g, "").replace(/-/g, "").toLowerCase();
  return clubs
    .filter((c) => c.linkSource === "netlip" && c.howToJoinUrl)
    .filter((c) => !haystack.includes(normalizeUrl(c.howToJoinUrl!)))
    .map((c) => ({ clubId: c.id, url: c.howToJoinUrl! }));
}

export type Warning = { clubId: string; message: string };

export function findWarnings(clubs: Club[]): Warning[] {
  const warnings: Warning[] = [];
  for (const c of clubs) {
    const meetsInPerson = c.format === "in_person" || c.format === "hybrid";
    if (meetsInPerson && !c.address) {
      warnings.push({ clubId: c.id, message: "meets in person but has no address" });
    }
    if (meetsInPerson && c.address && c.lat === undefined) {
      warnings.push({ clubId: c.id, message: "has an address but no coordinates (run data:geocode)" });
    }
    const inToronto = c.address ? isTorontoAddress(c.address) : undefined;
    if (inToronto !== undefined && c.outsideToronto === inToronto) {
      warnings.push({ clubId: c.id, message: `outsideToronto is ${c.outsideToronto}, but the address says otherwise` });
    }
  }
  return warnings;
}

// Small seeded random generator (mulberry32), so `--seed 7` always gives the
// same sample. Math.random() cannot be seeded in JavaScript.
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleClubs(clubs: Club[], size: number, seed: number): Club[] {
  const random = seededRandom(seed);
  const copy = [...clubs];
  // Fisher-Yates shuffle, then take the first `size`.
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, size);
}

function main(): void {
  const { values } = parseArgs({
    options: {
      file: { type: "string", default: "data/clubs.json" },
      raw: { type: "string", default: "data/raw/netlip-plain.txt" },
      seed: { type: "string" },
    },
  });
  const seed = values.seed ? Number(values.seed) : Date.now() % 100000;
  const errors: string[] = [];

  let json: unknown;
  try {
    json = JSON.parse(readFileSync(values.file, "utf8"));
  } catch (error) {
    console.error(`✗ Cannot read ${values.file}: ${(error as Error).message}`);
    process.exit(1);
  }

  // 1. Shape: every record must match the schema.
  const parsed = ClubListSchema.safeParse(json);
  if (!parsed.success) {
    console.error(`✗ ${parsed.error.issues.length} schema problem(s):`);
    for (const issue of parsed.error.issues) {
      const [index, ...field] = issue.path;
      const id = Array.isArray(json) ? (json[Number(index)] as { id?: string })?.id : undefined;
      console.error(`  - club #${String(index)} (${id ?? "no id"}) ${field.join(".") || "(record)"}: ${issue.message}`);
    }
    process.exit(1); // the other checks need valid records
  }
  const clubs = parsed.data;
  console.log(`✓ ${clubs.length} clubs match the schema`);

  // 2. Duplicate ids.
  const duplicates = findDuplicateIds(clubs);
  if (duplicates.length) errors.push(`Duplicate ids: ${duplicates.join(", ")}`);

  // 3. Privacy: no emails or phone numbers.
  for (const hit of findPrivacyLeaks(clubs)) {
    errors.push(`Privacy: ${hit.kind} in ${hit.clubId}.${hit.field}: "${hit.text}"`);
  }

  // 4. Links said to come from the PDF must be in the PDF.
  let rawText = "";
  try {
    rawText = readFileSync(values.raw, "utf8");
  } catch {
    // The PDF and its text are kept out of git (they list staff contacts),
    // so on another computer this check is skipped instead of failing.
    console.log(`\n⚠ Skipped the link check: cannot read ${values.raw} (run: pdftotext NETLIP.pdf ${values.raw})`);
  }
  if (rawText) {
    for (const link of findUnsourcedLinks(clubs, rawText)) {
      errors.push(`Link not found in the PDF: ${link.clubId} → ${link.url}`);
    }
  }

  // 5. Counts next to the PDF cover counts.
  console.log("\nCounts (the PDF cover seems to count schedules, so compare sessions):");
  console.log("  table     clubs  sessions  cover");
  for (const row of countBySection(clubs)) {
    const mark = row.sessions === row.cover ? "" : `  (${row.sessions - row.cover > 0 ? "+" : ""}${row.sessions - row.cover})`;
    console.log(`  ${row.section.padEnd(8)}  ${String(row.clubs).padStart(5)}  ${String(row.sessions).padStart(8)}  ${String(row.cover).padStart(5)}${mark}`);
  }
  console.log(`  library clubs with a partner: ${countLibraryPartnerClubs(clubs)} (cover: ${COVER_PARTNERSHIP_COUNT} partnership programs)`);

  // 6. Warnings.
  const warnings = findWarnings(clubs);
  if (warnings.length) {
    console.log(`\n⚠ ${warnings.length} warning(s):`);
    for (const w of warnings) console.log(`  - ${w.clubId}: ${w.message}`);
  }

  // 7. Sample for a hand check against the PDF.
  console.log(`\n20 random clubs to check by hand against the PDF (seed ${seed}):`);
  for (const c of sampleClubs(clubs, 20, seed)) {
    console.log(`  p.${String(c.sourcePage).padStart(2)}  ${c.organization} — ${c.program} — ${c.scheduleOriginal.replace(/\s+/g, " ")}`);
  }

  // Summary.
  if (errors.length) {
    console.error(`\n✗ FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exitCode = 1;
  } else {
    console.log(`\n✓ PASSED: no errors, ${warnings.length} warning(s).`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
