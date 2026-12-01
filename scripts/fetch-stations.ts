// Builds data/ttc-stations.json: Toronto subway stations with coordinates.
//
//   npm run data:stations
//
// Run once; the file is committed. The app reads it locally, so a user who
// picks "near a station" sends their choice to no service at all.
// Data: OpenStreetMap via the Overpass API (© OpenStreetMap contributors, ODbL).
import { existsSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const OUTPUT = "data/ttc-stations.json";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const USER_AGENT = "HelloCircleIn-prototype/0.1";

// Subway stations inside the City of Toronto (Wikidata Q172). Stations can be
// mapped as a point (node) or an outline (way); `out center` gives a point for both.
const QUERY = `
[out:json][timeout:60];
area["wikidata"="Q172"]->.toronto;
(
  node["railway"="station"]["station"="subway"](area.toronto);
  way["railway"="station"]["station"="subway"](area.toronto);
);
out center tags;
`;

export type Station = { name: string; lat: number; lng: number };

type OverpassElement = {
  type: "node" | "way";
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: { name?: string };
};

/** Turns Overpass results into one entry per station name, sorted by name. */
export function toStations(elements: OverpassElement[]): Station[] {
  const byName = new Map<string, Station>();
  for (const el of elements) {
    const name = el.tags?.name?.trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!name || lat === undefined || lng === undefined) continue;
    // Transfer stations (e.g. Bloor-Yonge) appear once per line; keep the first.
    if (!byName.has(name)) {
      byName.set(name, { name, lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const RETRY_WAIT_MS = 10_000;
const MAX_RETRIES = 2;

async function fetchElements(): Promise<OverpassElement[]> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(OVERPASS, {
      method: "POST",
      headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: QUERY }),
    });
    if (response.ok) return ((await response.json()) as { elements: OverpassElement[] }).elements;
    // The public Overpass server is often busy (429) or briefly down (5xx): wait and retry.
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= MAX_RETRIES) throw new Error(`Overpass answered ${response.status}`);
    console.log(`  Overpass answered ${response.status}; retrying in ${RETRY_WAIT_MS / 1000} s…`);
    await new Promise((resolve) => setTimeout(resolve, RETRY_WAIT_MS));
  }
}

async function main(): Promise<void> {
  const elements = await fetchElements();
  const stations = toStations(elements);

  if (stations.length === 0) {
    // Never replace a good file with an empty one.
    throw new Error(`Overpass returned no stations; ${existsSync(OUTPUT) ? "kept the existing file" : "nothing written"}.`);
  }

  writeFileSync(OUTPUT, JSON.stringify(stations, null, 2) + "\n");
  console.log(`✓ Wrote ${stations.length} stations to ${OUTPUT}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: Error) => {
    console.error(`✗ ${error.message}`);
    process.exitCode = 1;
  });
}
