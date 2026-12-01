# Implementation Plan

- [x] 1. Set up dependencies, theme and layout
  - Install `leaflet`, `react-leaflet` and `@types/leaflet` (map), and `lucide-react` (line icons: clock, map pin, shield, book, church, users, sliders, target, info, arrow)
  - Replace the starter `app/page.tsx` content and the starter CSS: remove the dark-mode block and add the `@theme` tokens from the design (cream, card, chip, ink, ink-soft, coral, coral-strong, coral-tint, library/agency/faith with tints), the radius and the focus outline
  - `app/layout.tsx`: Nunito via `next/font/google`, `lang="en"`, title "Hello Circle In", no zoom lock; header with the speech-bubbles SVG logo, "Hello Circle In" and the Find/Ask nav pills (Ask disabled until the ask-chatbot spec); footer with the NETLIP source link and the schedules disclaimer
  - Styles written phone first: base classes for 320–1023 pixels, `lg:` only for additions
  - _Requirements: 6.1, 6.4, 6.5, 6.10_

- [x] 2. Implement the data loader and filter rules
- [x] 2.1 Create `lib/clubs.ts`
  - `StationSchema` / `StationListSchema` (non-empty name, Toronto-area lat/lng, unique names)
  - `getClubs()`, `getClub(id)`, `getStations()`: import the JSON files and parse them with the schemas once (memoized), so invalid data fails the build
  - _Requirements: 7.1_

- [x] 2.2 Write unit tests for the data loader
  - `lib/clubs.test.ts`: the real `data/clubs.json` and `data/ttc-stations.json` parse, every club id is unique, `getClub` returns a known club and `undefined` for an unknown id
  - _Requirements: 7.1, 5.7_

- [x] 2.3 Create `lib/filters.ts`
  - Types `Filters`, `ClubMatch`, `TimeOfDay`, `StatusChoice`, `ReferencePoint`
  - `timeOfDay`, `admitsStatus` (the table in the design), `distanceKm` (haversine), `daysUntil`
  - `filterClubs(clubs, filters, today)` with the six rules from the design in order: outside Toronto, online, programType and womenOnly, status, day and time (irregular sessions never match a day or time), and sorting (distance with a reference point, otherwise next session day; ties by start time, then organization)
  - Pure module: no React and no browser APIs, with comments explaining each rule
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 2.4, 2.5, 7.2_

- [x] 2.4 Write unit tests for the filter rules
  - `lib/filters.test.ts` with fictional clubs: each rule on its own, every cell of the `admitsStatus` table, the time boundaries (11:59, 12:00, 16:59, 17:00), day and time together, irregular sessions, both sort orders (online and unlocated clubs last), `distanceKm` on a known pair, `daysUntil` wrapping from Sunday
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 2.4, 2.5_

- [x] 3. Checkpoint - Verify all tests pass
  - Run `npm test` and `npx tsc --noEmit`
  - Address any failures before continuing

- [x] 4. Implement formatting, glossary and colour checks
- [x] 4.1 Create `lib/format.ts`
  - `formatTime`, `formatSession` (with the time of day in brackets for the detail page), `sessionChip`, `formatDistance`, `eligibilityLabel`, `sectionLabel`, `placeLabel` (nearest station within 1.5 km, otherwise the district from the address, "Online" or "Outside Toronto · town"), `todayInToronto`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 5.1_

- [x] 4.2 Write unit tests for formatting
  - `lib/format.test.ts`: 12:00 PM and 12:30 AM, biweekly and irregular sessions, distance rounding, `todayInToronto` near midnight UTC, `placeLabel` (station, district, Online, Outside Toronto), `sessionChip` (one session, same time on two days, "+N more")
  - _Requirements: 2.1, 2.4, 5.1_

- [x] 4.3 Create `lib/glossary.ts` with tests
  - `TERMS` for Permanent Resident, Convention Refugee, Protected Person, Refugee Claimant, IRCC eligible, CLB, LINC, Live-in Caregiver and SWIS: two short plain sentences each, ending with "This is general information, not immigration advice."
  - `termsIn(text)`, case-insensitive; `lib/glossary.test.ts` checks that it finds "Convention Refugees", "protected person" and "IRCC eligible", and finds nothing in "Open to all"
  - _Requirements: 5.4_

- [x] 4.4 Write the colour contrast test
  - `lib/contrast.test.ts` reads the colour tokens from `app/globals.css` and checks every text/background pair used by the design (ink and ink-soft on cream, card and chip; white on coral-strong and on each type colour; each type colour on its tint) is at least 4.5:1
  - _Requirements: 6.7_

- [x] 5. Checkpoint - Verify all tests pass
  - Run `npm test` and `npx tsc --noEmit`
  - Address any failures before continuing

- [x] 6. Build the Find page
- [x] 6.1 Create the page, cards and list
  - `app/page.tsx` (Server): the intro (bubbles illustration, "Find an English club", subtitle "Practice English with friendly people. Most clubs are free and relaxed.") and `<FindView clubs stations />`
  - `components/find/FindView.tsx` (Client): filter state with the defaults, `today` from `todayInToronto`, `filterClubs` in `useMemo`, `selectedId`
  - `components/ClubCard.tsx` and `components/find/ClubList.tsx` as in the prototype: icon circle, program, organization, chip row (type tag, session chip, place chip, who-can-join chip, Outside Toronto and ESL class labels), address, source line, full-width coral-strong "See details ›" link to `/club/[id]`; the selected or hovered card gets a coral border
  - _Requirements: 2.1, 2.2, 2.3, 2.6, 2.7, 6.2, 6.6, 6.8_

- [x] 6.2 Create the filter bar and bottom sheet
  - `BottomSheet`: slides up on a phone (max 85% height), popover under the pill on `lg:`; ESC and backdrop close it; focus is trapped inside and returned to the pill
  - `FilterBar`: on a phone, one row of four pills (Day, Time, Area, Who can join) that scrolls sideways; on `lg:`, the prototype's labelled selects in a white panel. Under them, "More options" (program type, women only, include outside Toronto) and the helper line
  - _Requirements: 1.1, 1.6, 6.3, 6.6, 6.9, 6.10_

- [x] 6.3 Create the Area chooser with "Near me" and the station search
  - `NearChooser`: Anywhere, Near me, Near a subway station, Online. Under "Near me", the line "We use your location only to sort clubs by distance. It stays on this phone." "Near me" calls `navigator.geolocation.getCurrentPosition` only in its click handler; on an error it shows the plain message and moves focus to the station search
  - `StationSearch`: a case-insensitive "contains" match on the local station list, at most 6 suggestions in 44-pixel rows
  - The reference point is kept only in React state; clearing it returns to sorting by next session
  - _Requirements: 1.5, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 6.4 Create the results summary and empty state
  - `ResultSummary`: "N clubs found", the schedules note, the active-filter chips; when there are no matches, a plain message, "Undo last filter" (FindView remembers the previous filters) and "Clear all filters"
  - _Requirements: 1.7, 2.6_

- [x] 6.5 Create the map and the Map/List toggle
  - `components/find/ClubMap.tsx` (react-leaflet, imported with `next/dynamic` and `ssr: false` from FindView): softened OpenStreetMap tiles, attribution, `divIcon` pill pins with the session text and the type-colour border, the selected pin in coral-strong, fit to the results, "N clubs not on the map" note, and a fallback message if the map fails to load
  - Selecting a pin selects its card (scroll into view on `lg:`, a one-card preview with "Open" on a phone)
  - `MapToggle`: a fixed coral-strong button at the bottom of the screen on a phone, `lg:hidden`; on `lg:` the list and map sit side by side
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 6.11_

- [x] 7. Checkpoint - Verify all tests pass
  - Done: tests, tsc and build pass. The author's first look at the wide layout matched the prototype; the overlapping map pins it showed were fixed (dots below zoom 13, `invalidateSize` before fitting)
  - Run `npm test`, `npx tsc --noEmit` and `npm run build`
  - Address any failures before continuing

- [x] 8. Build the Club detail page (optional 8.4 not done as a script; three built pages were checked by hand with curl: sections present, no email)
- [x] 8.1 Create the route
  - Note: with `next start` locally, an unknown id showed "Club not found" with HTTP 200; on Vercel (checked 2026-11-30) it answers a real 404. Req 5.7 is met
  - `app/club/[id]/page.tsx`: `generateStaticParams()` with every club id, await `params`, `getClub(id)`, `notFound()` for an unknown id, `generateMetadata()` with "<program> – <organization>"
  - `app/club/[id]/not-found.tsx`: "Club not found" with a link back to Find
  - _Requirements: 5.7, 7.3_

- [x] 8.2 Create the header and the when-and-where section
  - "← All clubs" link, `ClubHeader` (icon, program as `h1`, organization, chip row), `WhenWhere` (each session with its time of day, address with place label, "Open in maps" link, or "Online")
  - `MiniMap` (react-leaflet with `next/dynamic` and `ssr: false`, about 180 pixels tall, one pin, no scroll-wheel zoom, attribution), shown only when the club has coordinates
  - _Requirements: 5.1_

- [x] 8.3 Create the who-can-join, how-to-join, more-details and source sections
  - `WhoCanJoin` box with the original wording (or the "does not say" text) and a `TermExplainer` `<details>` for each term found; no link when no term is found
  - `HowToJoin` box: a full-width coral-strong link button (new tab, `rel="noopener noreferrer"`) when there is a link; otherwise "Contact <organization> and ask about "<program>"."
  - `MoreDetails` `<details>` (closed by default) with the original schedule, notes, library partner, also-listed-in and directory page; `SourceLine` with the source link, last-checked date and the two disclaimers
  - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 5.8, 6.9_

- [ ]* 8.4 Write a check of the built detail pages
  - A small script or test that reads the prerendered HTML of one real club page after `npm run build` and checks that it contains the program name and "NETLIP directory", and no email pattern
  - _Requirements: 5.3, 5.5, 7.3_

- [x] 9. Final Checkpoint - Ensure all tests pass
  - Done: 147 tests, tsc, lint, build (151 static pages) and data:verify pass. The author reviewed Find (phone and wide) and the detail page in the browser
  - Known gaps, accepted for the demo: map pins are dots without labels below zoom 13 (Req 3.3, documented in the design); map dots are 20 pixels, smaller than the 44-pixel target (Req 6.6), but each club is also reachable from its card; the 320-pixel width was not checked by hand (the author checked at about 350 pixels)
  - First Vercel deploy from `main` (2026-11-30): https://hello-circle-omega.vercel.app — pages 200, unknown club 404, HTTPS on, `NETLIP.pdf` and `data/raw/` not served
  - Run `npm test`, `npx tsc --noEmit`, `npm run build` and `npm run data:verify`
  - Verify all requirements are covered and review the implementation against the design and the prototypes
