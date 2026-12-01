// Adds map coordinates (lat/lng) to in-person and hybrid clubs.
//
//   npm run data:geocode
//
// Uses Nominatim, the free OpenStreetMap geocoder, following its usage policy:
// at most 1 request per second and a User-Agent that names the app. Only the
// club's public street address is sent (never `areaOriginal`, never user data).
// Coordinates are saved after each success, so an interrupted run loses nothing,
// and clubs that already have coordinates are skipped on the next run.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { ClubListSchema, type Club } from "@/lib/club-schema";

const CLUBS_FILE = "data/clubs.json";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "HelloCircleIn-prototype/0.1";
const WAIT_MS = 1100; // a little over 1 second between requests
const RETRY_WAIT_MS = 5000;
const MAX_RETRIES = 2;

const POSTAL_CODE = /\b([A-Z]\d[A-Z])\s?\d[A-Z]\d\b/i;

/** Clubs that need coordinates: they meet in person, have an address, and have no lat yet. */
export function selectClubsToGeocode(clubs: Club[]): Club[] {
  return clubs.filter(
    (c) => (c.format === "in_person" || c.format === "hybrid") && c.address && c.lat === undefined,
  );
}

/**
 * Addresses to try, best first. Many PDF addresses start with a place name
 * ("SIP 3227 Eglinton Ave. E., ..."), which can confuse the geocoder, so the
 * second try starts at the street number. A bare place name gets ", Toronto, ON".
 */
export function addressCandidates(address: string): string[] {
  const candidates = [address];
  const fromNumber = address.match(/\b\d+[A-Z]?\s+[A-Za-z].*$/)?.[0];
  if (fromNumber && fromNumber !== address) candidates.push(fromNumber);
  // Nominatim does not understand unit, suite or floor details, so the last
  // try keeps only "number street, city, ON".
  const simple = stripUnitDetails(fromNumber ?? address);
  if (!candidates.includes(simple)) candidates.push(simple);
  if (!/\b(ON|Ontario)\b/.test(address)) candidates.push(`${address}, Toronto, ON`);
  return candidates;
}

/** "3227 Eglinton Ave. E., Unit 135, Toronto, ON M1J 3M5" -> "3227 Eglinton Ave. E., Toronto, ON" */
export function stripUnitDetails(address: string): string {
  return address
    .replace(POSTAL_CODE, "")
    .replace(/\b(unit|suite)\s+\w+/gi, "")
    .replace(/\b(ground|\d+(st|nd|rd|th))\s+floor\b/gi, "")
    .replace(/\b\d+\s+level\b/gi, "")
    .replace(/@\s*\w+\*?/g, "")
    .replace(/\s*,\s*(,\s*)+/g, ", ") // collapse empty ", ," left behind
    .replace(/\s{2,}/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/[\s,]+$/, "")
    .trim();
}

/** First 3 characters of a Canadian postal code ("M6K"), or undefined. */
export function postalArea(text: string | undefined): string | undefined {
  return text?.match(POSTAL_CODE)?.[1].toUpperCase();
}

type Found = { lat: number; lng: number; postcode?: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function geocode(query: string): Promise<Found | null> {
  const url = `${NOMINATIM}?${new URLSearchParams({
    q: query,
    format: "jsonv2",
    countrycodes: "ca",
    addressdetails: "1",
    limit: "1",
  })}`;

  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (response.ok) {
      const results = (await response.json()) as { lat: string; lon: string; address?: { postcode?: string } }[];
      if (results.length === 0) return null;
      const [first] = results;
      return { lat: Number(first.lat), lng: Number(first.lon), postcode: first.address?.postcode };
    }
    // Retry only when the service is busy (429) or has a server error (5xx).
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= MAX_RETRIES) {
      throw new Error(`Nominatim answered ${response.status} for "${query}"`);
    }
    await sleep(RETRY_WAIT_MS);
  }
}

async function main(): Promise<void> {
  const clubs = ClubListSchema.parse(JSON.parse(readFileSync(CLUBS_FILE, "utf8")));
  const todo = selectClubsToGeocode(clubs);
  console.log(`${todo.length} club(s) need coordinates.`);

  const cache = new Map<string, Found | null>(); // the same address is often used by several clubs
  const notFound: string[] = [];
  const postalMismatch: string[] = [];
  let requests = 0;

  for (const club of todo) {
    let found: Found | null = null;
    for (const query of addressCandidates(club.address!)) {
      if (!cache.has(query)) {
        if (requests > 0) await sleep(WAIT_MS);
        requests++;
        cache.set(query, await geocode(query));
      }
      found = cache.get(query)!;
      if (found) break;
    }

    if (!found) {
      notFound.push(`${club.id}  (${club.address})`);
      continue;
    }

    // If the PDF address has a postal code, the result should be in the same
    // postal area. A mismatch usually means a wrong pin, so it is not saved.
    const expected = postalArea(club.address);
    const got = postalArea(found.postcode);
    if (expected && got && expected !== got) {
      postalMismatch.push(`${club.id}  (expected ${expected}, got ${got}: ${club.address})`);
      continue;
    }

    club.lat = Number(found.lat.toFixed(6));
    club.lng = Number(found.lng.toFixed(6));
    writeFileSync(CLUBS_FILE, JSON.stringify(clubs, null, 2) + "\n"); // save after each success
    console.log(`  ✓ ${club.id}`);
  }

  console.log(`\nDone: ${requests} request(s) sent, ${todo.length - notFound.length - postalMismatch.length} club(s) updated.`);
  if (notFound.length) {
    console.log(`\nNot found (${notFound.length}), coordinates left empty:`);
    for (const line of notFound) console.log(`  - ${line}`);
  }
  if (postalMismatch.length) {
    console.log(`\nPostal area mismatch (${postalMismatch.length}), not saved — check by hand:`);
    for (const line of postalMismatch) console.log(`  - ${line}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: Error) => {
    console.error(`✗ ${error.message}`);
    process.exitCode = 1;
  });
}
