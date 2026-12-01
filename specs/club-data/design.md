# Club Data Design Document

## Overview

Club Data is a one-time data pipeline that runs on the developer's computer. Its output is a set of static files committed to git, which the Next.js app reads later.

The steps are:

1. `pdftotext -layout` turns `NETLIP.pdf` into a plain-text copy, `data/raw/netlip.txt`, kept for traceability.
2. Claude Code reads that text table by table and writes the Club records into `data/clubs.json`. This is the "AI reads the PDF" job from section 7 of `docs/prd.md`, done during development, so it needs no API key.
3. One shared **zod** schema (`lib/club-schema.ts`) defines what a valid Club is. The verify script uses it now, and the app will use it later, so the rules live in one place.
4. Three TypeScript scripts, run with `npx tsx`, check the data, add coordinates, and fetch the subway stations.

Nothing here runs on the server or in the browser. The scripts are like small Python CLI scripts, and zod plays the role that pydantic plays in Python.

Because the Next.js app (spec `find-and-detail`) will live in the same folder, this spec creates the Next.js project skeleton first, so that `package.json`, `tsconfig.json` and the folder layout are set once.

## Architecture

```mermaid
graph TD
    PDF[NETLIP.pdf] -->|pdftotext -layout| RAW[data/raw/netlip.txt]
    RAW -->|Claude Code reads table by table| CLUBS[data/clubs.json]
    SCHEMA[lib/club-schema.ts<br/>zod schema + types] --> VERIFY
    SCHEMA --> GEO
    CLUBS --> VERIFY[scripts/verify-data.ts]
    RAW --> VERIFY
    CLUBS --> GEO[scripts/geocode.ts]
    GEO -->|1 request per second| NOM[(Nominatim<br/>OpenStreetMap)]
    GEO -->|adds lat/lng| CLUBS
    OVP[(Overpass API<br/>OpenStreetMap)] --> STF[scripts/fetch-stations.ts]
    STF --> ST[data/ttc-stations.json]
    VERIFY --> REPORT[Console report<br/>exit code 0 or 1]
    CLUBS -.later.-> APP[Next.js app]
    ST -.later.-> APP
```

**Key Architectural Principles:**

- **The data files are the source of truth.** `data/clubs.json` is a reviewed file in git, not regenerated on every build. Every change shows up in a git diff.
- **One schema for all code.** The `Club` type is inferred from the zod schema (`z.infer`), so the data rules and the TypeScript type cannot drift apart.
- **Fail loudly on privacy and shape problems, warn on counts.** A privacy leak or an invalid record stops the build. A difference from the PDF cover counts is expected (the cover counts schedules), so it is reported but not fatal.
- **Never invent.** No time, address, URL or coordinate is guessed. When a value is unknown, its field is left empty and the record is flagged in the report.

## Components and Interfaces

### Project skeleton

- `create-next-app` with TypeScript, Tailwind, ESLint and the App Router, no `src/` folder.
- The repo already holds files (`NETLIP.pdf`, `docs/`, `specs/`, `.specsmd/`, `.claude/`), and `create-next-app` refuses a non-empty folder. So the skeleton is generated in a temporary folder and its files are moved into the repo root.
- Dev dependencies added: `tsx` (runs TypeScript scripts), `zod` (schema), `vitest` (tests).
- npm scripts: `data:verify`, `data:geocode`, `data:stations` and `test`.

### `lib/club-schema.ts` module

Holds the zod schema, the inferred types, and small pure helpers used by the scripts and, later, by the app.

```typescript
export const ClubSchema: z.ZodObject<...>;          // .strict(): unknown keys are rejected
export type Club = z.infer<typeof ClubSchema>;
export type Session = Club["sessions"][number];
export const ClubListSchema: z.ZodArray<typeof ClubSchema>;

export function isTorontoAddress(address: string): boolean | undefined;   // postal code starts with "M", or city is Toronto/North York/Scarborough/Etobicoke/East York/York; undefined when the address names no city or postal code
```

### `lib/privacy.ts` module

```typescript
export type PrivacyHit = { clubId: string; field: string; kind: "email" | "phone"; text: string };
export function findPrivacyLeaks(clubs: Club[]): PrivacyHit[];
```

- Email pattern: `/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i`.
- Phone pattern: 10 digits with optional brackets, spaces, dots or dashes (for example `416-921-1800` or `(647) 296-0147`), plus `1-` long-distance forms. It also flags `Ext`/`ext.`.
- Every string field is scanned except `howToJoinUrl`, where a URL with long digit strings could raise false alarms. For that field, only the email pattern applies, which catches `mailto:` links.

### `scripts/verify-data.ts`

```typescript
async function main(): Promise<void>;   // exit code 0 = pass, 1 = fail
```

Steps:

1. Read `data/clubs.json` and parse it with `ClubListSchema`.
   - **Fail** on any schema error, and print the club id and field (Req 5.4).
   - **Fail** on duplicate ids.
2. Run `findPrivacyLeaks`. **Fail** on any hit, and print each one (Req 5.3).
3. For each section, print the number of Clubs and Sessions next to the cover counts. Print the number of library Clubs with a `libraryPartner` next to 15 (Req 5.1, 5.2).
4. **Fail** if any link with `linkSource: "netlip"` does not appear in `data/raw/netlip-plain.txt` (compared after removing whitespace and line breaks, and ignoring `https://` and a trailing `/`). This proves the link came from the PDF and was not invented (Req 4.4). The plain (non-layout) text is used here because it keeps each table cell together, so a URL wrapped over two lines becomes whole again once whitespace is removed. In the layout text, other columns sit between the two halves.
5. **Warn** about:
   - In-person or hybrid Clubs with no address.
   - Clubs with an address but no coordinates.
   - Clubs whose `outsideToronto` value disagrees with `isTorontoAddress`.
6. Print 20 random Clubs with their organization, program, schedule and `sourcePage` for a hand check (Req 5.5). A `--seed <n>` flag makes the sample repeatable.

### `scripts/geocode.ts`

```typescript
async function geocode(address: string): Promise<{ lat: number; lng: number } | null>;
async function main(): Promise<void>;
```

- Reads `data/clubs.json` and selects Clubs with `format` set to `in_person` or `hybrid`, an `address`, and no `lat` (Req 6.1, 6.5).
- Calls `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=ca&limit=1&q=<address>`.
  - Sends a generic `User-Agent: HelloCircleIn-prototype/0.1`, as the Nominatim usage policy requires. No personal email is sent.
  - Waits 1.1 seconds between requests (Req 6.3).
- Uses only `address`, never `areaOriginal` (Req 6.2).
- Tries up to three forms of each address (`addressCandidates`):
  1. The address as written.
  2. The address from the street number on, because many PDF addresses start with a place name such as "SIP …" or "The Settlement Resources Networking Hub, …".
  3. The address plus ", Toronto, ON", when it names no province.
  It caches results, so a shared address is requested only once.
- **Postal-area check:** if the PDF address has a postal code and the result's postal area (first 3 characters) differs, the coordinates are not saved and the club is listed for a hand check. This catches wrong pins caused by address typos in the PDF.
- Writes the coordinates back after each success, so an interrupted run loses nothing. At the end it lists the ids it could not find (Req 6.4).

### `scripts/fetch-stations.ts`

- One Overpass API query for subway stations in Toronto (`railway=station` with `station=subway`, inside the City of Toronto boundary).
- Writes `data/ttc-stations.json` as `{ name, lat, lng }[]`, sorted by name and deduplicated by name (Req 7.1, 7.2).
- Run once. The file is committed, and the app never calls Overpass.

### Extraction procedure (Claude Code, not a script)

1. `pdftotext -layout NETLIP.pdf data/raw/netlip.txt`.
2. Go table by table and page by page. For each row, apply the club rules from `docs/decisions.md`:
   - Split when the level, place or format changes.
   - Keep one Club with several Sessions when only the day or time changes.
   - Store a Club once when it appears in two tables, and set `alsoListedIn`.
   - Copy the original wording of the schedule and eligibility exactly.
3. Drop the contact column completely. The only thing kept from it is a URL, and only if it is a website or registration link.
4. Write the records into `data/clubs.json`, sorted by section, then organization, then id.
5. Add official links by hand, only for the highest-value Clubs without a link (library branch pages on tpl.ca and the large agencies). Each added link is checked in a browser, and `linkCheckedOn` is set (Req 4.5).

## Data Models

### Club Entity

One record per program at one place, or online.

```typescript
interface Club {
  id: string;                    // kebab-case slug: organization + program/level + place, e.g. "tno-thorncliffe-ecc"
  organization: string;          // as written in the source
  program: string;               // as written in the source
  section: "agency" | "library" | "faith";   // Source_Table where it was first found
  alsoListedIn: ("agency" | "library" | "faith")[];   // other tables, [] if none
  libraryPartner?: string;       // LSP partner organization (library clubs only)
  programType: "conversation" | "esl_class" | "other";
  eligibilityOriginal: string;   // exact wording, "" when the table has none
  eligibilityCategory: "open" | "priority_ircc" | "ircc_eligible" | "ircc_and_claimants" | "members_only" | "not_stated";
  audience: ("women" | "seniors_55" | "adults_18" | "families" | "students")[];  // [] if none
  format: "in_person" | "virtual" | "hybrid";
  address?: string;              // full street address as written; absent for virtual-only
  lat?: number;                  // from geocode.ts
  lng?: number;
  outsideToronto: boolean;
  areaOriginal?: string;         // as listed; never used for the map
  scheduleOriginal: string;      // exact wording
  sessions: Session[];           // at least 1
  notes?: string;                // season, cost, level, registration rules; plain text, no contact details
  howToJoinUrl?: string;
  linkSource?: "netlip" | "official_site";
  linkCheckedOn?: string;        // YYYY-MM-DD, required when linkSource is "official_site"
  sourcePage: number;            // printed page number in the PDF
  source: "NETLIP directory, 2nd edition, Dec. 2025";
  lastVerified: string;          // YYYY-MM-DD the record was checked against the PDF
}

interface Session {
  day?: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";   // absent when unknown
  start?: string;                // "HH:MM", 24-hour
  end?: string;                  // "HH:MM", 24-hour
  frequency: "weekly" | "biweekly" | "monthly" | "irregular";
}
```

`eligibilityCategory` meanings, for the filter:

| Value | Meaning | Example wording |
|---|---|---|
| `open` | Anyone can join | "Open to all", "Everyone" |
| `priority_ircc` | Open to all, with priority for PR/refugees | "Open to all with priority for permanent residents…" |
| `ircc_eligible` | Only PR, convention refugees, protected persons (and similar) | "Permanent Residents; Convention Refugees; Protected person" |
| `ircc_and_claimants` | PR, convention refugees and refugee claimants | "Permanent residents; Convention refugees; Refugee claimants" |
| `members_only` | Must be a client or member of the organization | YMCA Newcomer Information Centre members, SWIS hub students |
| `not_stated` | The table gives no eligibility | Library rows and most faith-based rows |

**Validation Rules:**

- `id`: required, unique, matches `^[a-z0-9]+(-[a-z0-9]+)*$`.
- `organization`, `program`, `scheduleOriginal`: required, non-empty, trimmed.
- `alsoListedIn`: must not include the club's own `section`.
- `libraryPartner`: allowed only when `section` is `library` or `alsoListedIn` includes `library`.
- `address`: required when `format` is `in_person` (otherwise the verify script warns, because a few PDF rows have no address).
- `lat`/`lng`: both present or both absent. `lat` is between 41 and 57 and `lng` is between -96 and -74 (Ontario bounds).
- `sessions`: at least 1 item.
  - `start` and `end` match `^([01]\d|2[0-3]):[0-5]\d$`.
  - `end` is later than `start` when both are present.
  - `frequency` is `irregular` when `day` is absent.
- `howToJoinUrl`: a valid `https://` or `http://` URL. It requires `linkSource`.
- `linkCheckedOn`: required when `linkSource` is `official_site`.
- `sourcePage`: an integer from 4 to 39.
- The object is **strict**: any other key (for example `contact` or `email`) fails validation. This is the main protection against staff names, since names cannot be detected reliably with a pattern.

### Station Entity

```typescript
interface Station {
  name: string;   // e.g. "Bloor-Yonge"
  lat: number;
  lng: number;
}
```

### Storage Format

| File | Format | Committed |
|---|---|---|
| `data/raw/netlip.txt` | `pdftotext -layout` output, used to read the tables | yes (traceability) |
| `data/raw/netlip-plain.txt` | plain `pdftotext` output, used to check link sources | yes |
| `data/clubs.json` | JSON array of `Club`, 2-space indent, stable order | yes |
| `data/ttc-stations.json` | JSON array of `Station` | yes |

## Error Handling

### Data validation (verify script)

| Error Type | Condition | Recovery Strategy |
|------------|-----------|-------------------|
| SchemaError | A record fails `ClubSchema` | Exit 1, print the id and the zod issue path. Fix the record by hand against `sourcePage` |
| DuplicateId | Two records share an id | Exit 1. Rename one, adding the place or level |
| PrivacyLeak | Email or phone pattern found | Exit 1, print the club id, field and text. Remove the text |
| UnsourcedLink | A `netlip` link is not found in the raw text | Exit 1. Fix the URL, or change the source to `official_site` with a check date |
| CountMismatch | Session counts differ from the cover counts | Warning only. Print both numbers for the demo |
| MissingAddress / MissingCoords / TorontoFlagMismatch | See the verify script steps above | Warning only. Fix if the club should appear on the map |

### Network (geocode and stations scripts)

| Error Type | Condition | Recovery Strategy |
|------------|-----------|-------------------|
| NotFound | Nominatim returns no result | Leave coordinates empty, list the id. Optionally retry with a simpler address (street + postal code) |
| HttpError / RateLimited | Non-200 response or 429 | Wait 5 seconds and retry up to 2 times, then skip the club and continue |
| NetworkDown | fetch throws | Stop. Already-saved coordinates are kept because each success is written immediately |
| OverpassBusy | Overpass answers 429 or 5xx (common on the public server) | Wait 10 seconds and retry up to 2 times |
| OverpassEmpty | The stations query returns 0 results | Exit 1 without overwriting the existing `ttc-stations.json` |

### Recovery Strategies

- **Automatic Retry**: only for HTTP 429 and 5xx, with 2 retries and a 5-second wait.
- **Fallback State**: missing coordinates mean the club is listed but has no map pin. Missing links mean the app shows "Contact the organization".
- **User Notification**: every script ends with a plain summary: what passed, what failed, and what needs a hand check.

## Testing Strategy

### Unit Tests (Vitest)

- `lib/club-schema.ts`:
  - A valid sample Club passes.
  - Each validation rule rejects a bad sample: an extra `email` key, a bad time, `end` before `start`, a missing `linkCheckedOn`, and a `libraryPartner` on an agency club.
  - `isTorontoAddress` gives the right answer for Toronto addresses (postal code starting with `M`) and for Oakville, Richmond Hill, Thornhill and Port Elgin.
- `lib/privacy.ts`: finds the phone formats seen in the PDF (`416-921-1800`, `(647) 296-0147`, `416- 682-2505`, `1-519-613-8829`, `Ext 425`) and emails. It does not flag a normal https URL in `howToJoinUrl`.
- Tests use small fictional sample records, not real PDF rows, as `docs/prd.md` asks for made-up test data.

### Integration Tests

- `npm run data:verify` on the real `data/clubs.json` exits 0, and its report is saved for the demo.
- `npm run data:geocode` run twice: the second run makes no requests (all coordinates already present, or listed as not found).
- Hand check: the 20 random clubs printed by the verify script are compared with the PDF pages, and any error found is fixed and listed (section 10 of `docs/prd.md`).

### Test Organization

- Test files: `*.test.ts`, next to the source (`lib/club-schema.test.ts`, `lib/privacy.test.ts`).
- Framework: Vitest. `npm test` runs it.

## Requirement Coverage

| Requirement | Covered by |
|---|---|
| 1 One record per club | Extraction procedure, `ClubSchema` (`programType`, `outsideToronto`), `isTorontoAddress` |
| 2 Fields for filtering | `ClubSchema` (`scheduleOriginal`, `eligibilityOriginal`, `sessions`, `format`, `eligibilityCategory`) |
| 3 No duplicates | Extraction procedure, `alsoListedIn`, `libraryPartner`, `sourcePage`, duplicate-id check |
| 4 Privacy and join links | Strict schema, `findPrivacyLeaks`, link-source check, `linkCheckedOn` |
| 5 Verification | `scripts/verify-data.ts` |
| 6 Coordinates | `scripts/geocode.ts` |
| 7 Stations | `scripts/fetch-stations.ts`, `data/ttc-stations.json` |
