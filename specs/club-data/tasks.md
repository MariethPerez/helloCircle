# Implementation Plan

- [x] 1. Set up the project skeleton and test tooling
  - Generate a Next.js app (TypeScript, Tailwind, ESLint, App Router, no `src/`) in a temporary folder with `create-next-app`, then move its files into the repo root without overwriting `README.md`, `docs/`, `specs/`, `.specsmd/` or `.claude/`
  - Add dev dependencies: `tsx`, `zod`, `vitest`
  - Add npm scripts: `test` (vitest run), `data:verify`, `data:geocode`, `data:stations`
  - Add `vitest.config.ts` with the `@/` path alias, and make sure `.gitignore` keeps `data/` files tracked
  - Create the folders `lib/`, `scripts/` and `data/raw/`
  - _Requirements: 5.1, 6.1, 7.2_

- [x] 2. Implement the shared data schema and privacy scanner
- [x] 2.1 Create `lib/club-schema.ts`
  - Strict zod schemas for `Session` and `Club` with every field and validation rule from the design (id pattern, times, `end` after `start`, `irregular` when no day, lat/lng together and within Ontario bounds, `alsoListedIn` without the club's own section, `libraryPartner` only for library clubs, `linkSource` with `howToJoinUrl`, `linkCheckedOn` for `official_site`, `sourcePage` 4–39)
  - Export `ClubSchema`, `ClubListSchema` and the inferred types `Club` and `Session`
  - Implement `isTorontoAddress(address)` (postal code starting with `M`, or a Toronto city/district name)
  - Short comments explaining zod and `z.infer`, comparing them with pydantic
  - _Requirements: 1.1, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 3.2, 3.3, 3.4, 4.3_

- [x] 2.2 Write unit tests for the schema
  - `lib/club-schema.test.ts` with fictional sample clubs
  - A valid club passes, and each rule rejects a bad sample (extra `email` key, bad time, `end` before `start`, missing `linkCheckedOn`, `libraryPartner` on an agency club, a day missing without `irregular`)
  - `isTorontoAddress` is true for `M`-postal-code addresses and false for Oakville, Richmond Hill, Thornhill and Port Elgin
  - _Requirements: 1.6, 2.3, 2.4, 3.3, 4.3, 4.5_

- [x] 2.3 Create `lib/privacy.ts`
  - `findPrivacyLeaks(clubs)` scans every string field for email and phone patterns (including `Ext` and `1-` long-distance forms), and only the email pattern on `howToJoinUrl`
  - Returns `{ clubId, field, kind, text }[]`
  - _Requirements: 4.1, 4.2, 5.3_

- [x] 2.4 Write unit tests for the privacy scanner
  - `lib/privacy.test.ts`: detects `416-921-1800`, `(647) 296-0147`, `416- 682-2505`, `1-519-613-8829`, `Ext 425` and an email address
  - Does not flag a normal https registration URL in `howToJoinUrl`
  - _Requirements: 4.1, 4.2, 5.3_

- [x] 3. Checkpoint - Verify all tests pass
  - Run `npm test`
  - Address any failures before continuing

- [x] 4. Implement the verify script
- [x] 4.1 Create `scripts/verify-data.ts`
  - Load `data/clubs.json` and parse it with `ClubListSchema`, printing the club id and issue path for each error
  - Check for duplicate ids and run `findPrivacyLeaks`
  - Print clubs and sessions per section next to the cover counts (92, 39, 50), and library clubs with a partner next to 15
  - Check that every `linkSource: "netlip"` URL appears in `data/raw/netlip-plain.txt` (whitespace removed)
  - Warn about in-person clubs with no address, clubs with an address but no coordinates, and `outsideToronto` values that disagree with `isTorontoAddress`
  - Print 20 random clubs with their `sourcePage`, with an optional `--seed` flag
  - Exit with code 1 on errors and 0 otherwise, with a short plain summary at the end
  - _Requirements: 3.4, 4.1, 4.2, 4.4, 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 4.2 Write unit tests for the verify checks
  - Move the check logic into small exported functions (`countBySection`, `findDuplicateIds`, `findUnsourcedLinks`), so they can be tested without reading files
  - `scripts/verify-data.test.ts` with fictional clubs and a small fake raw text
  - _Requirements: 4.4, 5.1, 5.2, 5.4_

- [x] 5. Extract the PDF into `data/clubs.json`
- [x] 5.1 Create the raw text copy
  - Run `pdftotext -layout NETLIP.pdf data/raw/netlip.txt` (for reading the tables)
  - Run `pdftotext NETLIP.pdf data/raw/netlip-plain.txt` (for the verify script's link check)
  - _Requirements: 4.4_

- [x] 5.2 Extract the settlement agency table, pages 4–13
  - Apply the club rules from `docs/decisions.md` (split by level, place or format; one club with several sessions when only the day changes)
  - Copy the original schedule and eligibility wording, and set the normalized fields, `sourcePage` and `lastVerified`
  - Drop all contact text; keep only website or registration URLs, with `linkSource: "netlip"`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 3.4, 4.1, 4.2, 4.3, 4.4_

- [x] 5.3 Extract the settlement agency table, pages 14–22
  - Same rules as 5.2
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 3.4, 4.1, 4.2, 4.3, 4.4_

- [x] 5.4 Extract the library table, pages 23–30
  - Set `libraryPartner` from the "In Partnership with" column and the "LSP" marker
  - Set `eligibilityOriginal` to "" and `eligibilityCategory` to `not_stated`
  - _Requirements: 1.1, 1.3, 2.1, 2.2, 2.3, 2.5, 3.3, 3.4, 4.1, 4.2, 4.3_

- [x] 5.5 Extract the faith-based table, pages 31–39
  - Put level, age and cost from "Program Description" into `notes` and `audience`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 3.4, 4.1, 4.2, 4.3_

- [x] 5.6 Merge duplicates across tables
  - Merge the Salvation Army (agency and faith-based), the CultureLink library circles and the YMCA / Toronto Reference Library circle into single records, with `alsoListedIn` set
  - _Requirements: 3.1, 3.2, 3.3_

- [x] 6. Checkpoint - Verify all tests pass
  - Run `npm test`
  - Run `npm run data:verify`; it must exit 0 (count differences are warnings)
  - Address any failures before continuing

- [x] 7. Implement geocoding (optional 7.2 skipped)
- [x] 7.1 Create `scripts/geocode.ts`
  - Select in-person or hybrid clubs with an address and no `lat`
  - Query Nominatim with `countrycodes=ca`, a generic `User-Agent`, and a 1.1-second wait between requests
  - Use `address` only, never `areaOriginal`
  - Retry twice after 5 seconds on 429 or 5xx, and save `data/clubs.json` after each success
  - Print the ids that could not be found
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [ ]* 7.2 Write unit tests for geocoding selection
  - Export `selectClubsToGeocode(clubs)` and test that it skips virtual clubs, clubs without an address and clubs that already have coordinates
  - _Requirements: 6.1, 6.5_

- [x] 7.3 Run geocoding and fix the misses
  - Run `npm run data:geocode`, then run it again to confirm it makes no new requests
  - For addresses not found, retry with a simpler form (street and postal code) or leave the coordinates empty
  - _Requirements: 6.1, 6.4, 6.5_

- [x] 8. Implement the subway stations file
  - Create `scripts/fetch-stations.ts` with one Overpass query for subway stations in the City of Toronto
  - Write `data/ttc-stations.json` sorted and deduplicated by name; do not overwrite the file if the query returns no results
  - Run it once and commit the output
  - _Requirements: 7.1, 7.2_

- [x] 9. Checkpoint - Verify all tests pass
  - Run `npm test` and `npm run data:verify`
  - Address any failures before continuing

- [ ]* 10. Add official join links by hand
  - For clubs without a link, add the library branch pages on tpl.ca and the official sites of the largest agencies, each checked in a browser
  - Set `linkSource: "official_site"` and `linkCheckedOn`
  - _Requirements: 4.5_

- [x] 11. Final Checkpoint - Ensure all tests pass
  - Done 2026-11-30: 47 tests pass; data:verify passes (146 clubs, 4 warnings for rows with no address in the PDF); the 20-club sample with `--seed 2026` matched the PDF with no errors
  - Run `npm test` and `npm run data:verify`
  - Compare the 20 random clubs from the verify report with their PDF pages, and fix and list any errors
  - Confirm every requirement in `requirements.md` is covered by the code or data
