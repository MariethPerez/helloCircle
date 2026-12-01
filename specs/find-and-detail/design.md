# Find and Detail Design Document

## Overview

The two pages are built with the Next.js 16 App Router, React 19, TypeScript and Tailwind CSS v4, all already set up by the `club-data` spec. The project has `cacheComponents: true`.

The club data is static:

- `lib/clubs.ts` imports `data/clubs.json` and `data/ttc-stations.json` and validates them with zod when the server renders, so the build fails on bad data.
- Server Components pass the validated data to the pages.
- The Find page's filters and map run in the browser as Client Components, because they react to taps and to the optional browser location.
- All filtering rules live in one pure module, `lib/filters.ts`. It has no React and no browser APIs, so it is unit-tested with Vitest and reused by the `ask-chatbot` spec.

The map uses **Leaflet 1.9 with react-leaflet 5** and OpenStreetMap tiles: free, no API key, and the same data source as the station list. It is loaded with `next/dynamic` and `ssr: false`, so on a phone the list renders first and the map code downloads only when it is needed (Req 6.11).

Everything is **mobile first**:

- Tailwind classes without a prefix are the phone styles.
- `lg:` (1024 pixels) adds the wide-screen layout.
- Filters open in bottom sheets, and the Map/List switch is a fixed button within thumb reach.

Two Next.js 16 behaviours shape the design (checked in `node_modules/next/dist/docs/`):

1. **Unknown club ids.** With `cacheComponents`, `dynamicParams` is not allowed. So `app/club/[id]/page.tsx` exports `generateStaticParams()` with every club id, and calls `notFound()` for an id that is not in the data (Req 5.7, 7.3).
2. **State survives navigation.** With `cacheComponents`, Next.js keeps a visited page mounted but hidden (React `<Activity>`). When a user goes from Find to a club and back, the filters, the list position and any open sections are still there. Filters therefore stay in React state, not in the URL, and need no saving code (Req 6.9).

## Architecture

```mermaid
graph TD
    CJ[data/clubs.json] --> LC[lib/clubs.ts<br/>parse with ClubListSchema<br/>+ StationListSchema]
    ST[data/ttc-stations.json] --> LC
    LC --> FP[app/page.tsx<br/>Server Component]
    LC --> DP["app/club/[id]/page.tsx<br/>Server Component<br/>generateStaticParams + notFound()"]
    FP -->|clubs, stations as props| FV[components/find/FindView.tsx<br/>Client Component: filter state]
    FV --> FB[FilterBar + BottomSheet]
    FV --> CL[ClubList → ClubCard]
    FV --> MT[MapToggle<br/>phone only]
    FV -.next/dynamic ssr:false.-> CM[ClubMap<br/>react-leaflet]
    FV --> F[lib/filters.ts<br/>filterClubs, admitsStatus,<br/>timeOfDay, distanceKm]
    DP --> FMT[lib/format.ts]
    CL --> FMT
    DP --> TE[TermExplainer<br/>lib/glossary.ts]
    DP -.next/dynamic ssr:false.-> MM[MiniMap]
    F -.reused later.-> ASK[ask-chatbot spec]
    GEO((Browser<br/>geolocation)) -.only on tap, stays in page.-> FV
```

**Key Architectural Principles:**

- **Phone first, then enlarge.** Every component is written for a 320–1023 pixel screen first. `lg:` classes only add (side-by-side layout, popovers instead of sheets); they never fix a broken phone layout.
- **One rulebook for filtering.** `lib/filters.ts` is the only place that decides which clubs match. The UI and, later, the chatbot call it; neither re-implements a rule.
- **Data in, nothing out.** Pages read static, validated files. The user's location and choices stay in React state in the open tab; nothing is stored, logged or sent (Req 4.4).
- **Native HTML first.** Expanding sections use `<details>`/`<summary>` (keyboard accessible, stays open, no JavaScript). Buttons are `<button>`, links are `<a>`/`<Link>`.

## Components and Interfaces

### `lib/clubs.ts` (server only)

```typescript
export const StationSchema: z.ZodObject<{ name; lat; lng }>;
export type Station = z.infer<typeof StationSchema>;

export function getClubs(): Club[];                 // ClubListSchema.parse(clubsJson), memoized
export function getClub(id: string): Club | undefined;
export function getStations(): Station[];           // StationListSchema.parse(stationsJson)
```

### `lib/filters.ts` (pure, shared)

```typescript
export type TimeOfDay = "morning" | "afternoon" | "evening";
export type StatusChoice = "pr_or_protected" | "refugee_claimant" | "other_status";
export type ReferencePoint = { kind: "me" | "station"; label: string; lat: number; lng: number };

export interface Filters {
  day?: Day;                         // "mon"…"sun"
  timeOfDay?: TimeOfDay;
  near?: ReferencePoint | { kind: "online" };
  status?: StatusChoice;
  programType?: "conversation" | "esl_class";
  womenOnly: boolean;                // default false
  includeOutsideToronto: boolean;    // default false
}

export interface ClubMatch {
  club: Club;
  sessions: Session[];               // the sessions that match day/time (all sessions if no day/time filter)
  distanceKm?: number;               // set when near is a ReferencePoint and the club has coordinates
}

export function timeOfDay(start: string): TimeOfDay;              // <12:00 morning, <17:00 afternoon, else evening
export function admitsStatus(category: EligibilityCategory, status: StatusChoice): boolean;
export function distanceKm(a: LatLng, b: LatLng): number;         // haversine
export function daysUntil(day: Day, today: Day): number;          // 0–6
export function filterClubs(clubs: Club[], filters: Filters, today: Day): ClubMatch[];
```

`filterClubs` rules, in order:

1. Leave out clubs that are `outsideToronto`, unless `includeOutsideToronto` is on.
2. With `near.kind === "online"`, keep only `virtual` and `hybrid` clubs (Req 1.5).
3. With `programType`, keep only that type. With `womenOnly`, keep only clubs whose `audience` includes `women`.
4. With `status`, keep only clubs where `admitsStatus` is true (table below, Req 1.4).
5. With `day` and/or `timeOfDay`, keep only clubs that have at least one session on that day whose `start` is in that period (Req 1.2, 1.3). Sessions with no day or no start time, such as irregular ones, never match a day or time filter. Clubs whose only sessions are irregular are therefore shown only when no day or time filter is set.
6. Sort (Req 2.4, 2.5):
   - With a `ReferencePoint`, sort located clubs by `distanceKm`, then online clubs and clubs without coordinates by next session.
   - Without one, sort by the smallest `daysUntil(session.day, today)` over the matching sessions; clubs with only irregular sessions go last.
   - Ties are broken by start time, then by organization name.

`admitsStatus` table. It answers "may this club exclude me?"; when the data cannot say, the club is shown and its card label tells the user to check.

| eligibilityCategory | PR / protected person | Refugee claimant | Other status (visitor, student, worker, CUAET…) |
|---|---|---|---|
| `open` | ✓ | ✓ | ✓ |
| `priority_ircc` | ✓ | ✓ | ✓ |
| `ircc_eligible` | ✓ | ✗ | ✗ |
| `ircc_and_claimants` | ✓ | ✓ | ✗ |
| `members_only` | ✓ | ✓ | ✓ (label "Members only") |
| `not_stated` | ✓ | ✓ | ✓ (label "Ask the organization") |

### `lib/format.ts` (pure)

```typescript
export function formatTime(hhmm: string): string;              // "18:30" → "6:30 PM"
export function formatSession(s: Session): string;             // "Tue 6:00–7:30 PM", "Every other Fri 12:00 PM", "Schedule varies"
export function formatDistance(km: number): string;            // "0.8 km", "12 km"
export function eligibilityLabel(c: EligibilityCategory): string;  // short card label, e.g. "PR & refugees only"
export function sectionLabel(s: Section): "Library" | "Agency" | "Faith-based";
export function placeLabel(c: Club, stations: Station[]): string; // "Near Christie" | "Scarborough" | "Online" | "Outside Toronto · Oakville"
export function sessionChip(sessions: Session[]): string;        // "Thursday · 6:00 PM", "Mon & Wed · 5:00 PM", "Thursday · 6:00 PM +2 more"
export function pinLabel(sessions: Session[]): string;           // "Thu 6:00 PM", "Every other Fri 12:00 PM" (map pins)
export function todayInToronto(now: Date): Day;                // Intl with timeZone "America/Toronto"
```

### `lib/glossary.ts`

```typescript
export interface Term { id: string; match: RegExp; title: string; plain: string }
export const TERMS: Term[];                       // Permanent Resident, Convention Refugee, Protected Person,
                                                  // Refugee Claimant, IRCC eligible, CLB, LINC, Live-in Caregiver, SWIS
export function termsIn(text: string): Term[];    // which terms appear in a club's wording
```

Each `plain` text is at most two short sentences in everyday words. The page adds the exported `DISCLAIMER`, "This is general information, not immigration advice.", once under the open explanations, instead of repeating it in every term (Req 5.4, and the guardrail in section 7 of `docs/prd.md`).

### Pages

- **`app/layout.tsx`** (Server):
  - Nunito via `next/font/google`, `lang="en"`.
  - The header: a speech-bubbles SVG, "Hello Circle In", and a link to Find. Ask is added by the next spec.
  - A footer with the NETLIP source link and "Schedules may have changed since December 2025."
  - It does not disable zoom: no `maximum-scale` (Req 6.4).
- **`app/page.tsx`** (Server): `<FindView clubs={getClubs()} stations={getStations()} />`.
- **`app/club/[id]/page.tsx`** (Server):
  - `generateStaticParams()` returns every club id.
  - It awaits `params`, calls `getClub(id)`, and calls `notFound()` when there is no such club.
  - `generateMetadata()` sets the title to "<program> – <organization>".
- **`app/club/[id]/not-found.tsx`**: "Club not found", with a link back to Find (Req 5.7).

### Find components (`components/find/`, Client)

| Component | Responsibility | Phone (base) | Wide (`lg:`) |
|---|---|---|---|
| `FindView` | Holds `filters`, `view: "list" \| "map"`, `selectedId`, `today`; calls `filterClubs` with `useMemo` | Shows the list or the map, one at a time | List and map side by side; `view` ignored |
| `FilterBar` | Four pills (Day, Time, Near, Who can join) and "More options" | One row of pills that scrolls sideways (`overflow-x-auto`, snap); each opens a `BottomSheet` | Pills wrap; the sheet becomes a popover under the pill |
| `BottomSheet` | Accessible panel with a title, choices, "Clear" and "Done", built on the native `<dialog>` with `showModal()`, which traps focus, closes on ESC, makes the page behind inert and returns focus to the opener | Slides up from the bottom, max 85% height; backdrop tap closes | Centered panel (used for the Area chooser only; Day, Time and Who use native selects) |
| `NearChooser` | "Near me", station search, "Online" | Inside the sheet | Same |
| `StationSearch` | Text box with suggestions from `stations`, filtered by `name.toLowerCase().includes(text)`, max 6 | Large text box; the suggestions are 44-pixel rows | Same |
| `ResultSummary` | "12 clubs", the active-filter chips, and an empty state with "Undo last filter" (Req 1.7, 2.6) | Under the pills | Same |
| `ClubList` / `ClubCard` | Cards; hovering or focusing a card sets `selectedId` | **Compact card** (chosen by the author after the first phone review, so 2–3 clubs fit per screen): 40-pixel icon, title 17 pixels, organization 15 pixels, then plain icon rows "◷ sessions" and "⌖ place · ✓ who can join" (15 pixels), then the type tag and a coral "See details ›" text link whose `::after` covers the whole card (the whole card is tappable). No address or source line (they are on the detail page) | The prototype card: chip row, address, source line, full-width coral-strong "See details" button. Left column (about 36rem) |
| `MapToggle` | Fixed button: "Map" / "List" | `fixed bottom-4`, centered, coral, 48 pixels tall | Hidden (`lg:hidden`) |
| `ClubMap` | react-leaflet map: pins for matches with coordinates, a label per pin, the selected pin in coral, fit to the results, attribution, and a "N clubs not on the map" note | Full screen under the header when `view === "map"` | Right column, sticky, full height |

**Geolocation** (Req 4.1, 4.2, 4.6):

- Under the "Near me" choice (in the Area sheet on a phone, and beside the "Near me" pill on `lg:`), a small `ink-soft` line always reads: "We use your location only to sort clubs by distance. It stays on this phone." The user reads it before tapping, so before the browser's permission prompt appears.

- `navigator.geolocation.getCurrentPosition` is called only from the "Near me" button's click handler, with `{ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }`.
- On an error, the sheet shows "We couldn't get your location. You can pick a subway station instead." and moves focus to `StationSearch`.
- The position is put in `filters.near` and nowhere else.

**Pins:** below zoom 13 each club is a 20-pixel dot in its type colour (labelled pills overlapped at city zoom, as seen in the first build), with a "Zoom in to see the times" hint. From zoom 13 on, each club is a Leaflet `divIcon` with a small pill such as "Tue 6 PM" (the first matching session). The selected club always shows its pill. The selected club's pill is coral; other pills use the club's type colour. Clicking a pin selects it and scrolls the matching card into view (on a phone it shows a one-card preview at the bottom with "Open").

**Map tiles:** `https://tile.openstreetmap.org/{z}/{x}/{y}.png` with the attribution "© OpenStreetMap contributors". Light demo use is within the OpenStreetMap tile policy; a production launch would move to a tile provider.

### Detail components (`components/detail/`)

The page follows the detail prototype `docs/prototype/detail-wide-v1.png`. It is one white card with `rounded-3xl`, a coral "← All clubs" link above it, full width on a phone and centered at about 720 pixels wide on `lg:` (no two-column layout). Its parts, in order (Req 5.1):

1. **`ClubHeader`** (Server):
   - the type icon in a 56-pixel circle (72 pixels on `lg:`);
   - the program as the page `h1`, and the organization in `ink-soft`;
   - the same chip row as the card: the type tag, the session chip, the place chip and the who-can-join chip, plus "Outside Toronto" and "ESL class" when they apply.
2. **`WhenWhere`** (Server), as two rows with a coral line icon on the left:
   - **When**: every session, one per line, with the time of day in brackets ("Thursday, 6:00 PM (evening)"; "Every other Friday, 12:00 PM (afternoon)"; "Schedule varies – check with the organization").
   - **Address**: the street address and the place label ("3200 Lake Shore Blvd W · Etobicoke"), or "Online". It is followed by:
     - an "Open in maps" link (`https://www.openstreetmap.org/?mlat=…&mlon=…#map=17/…`, new tab);
     - a **`MiniMap`**: react-leaflet, `ssr: false`, about 180 pixels tall, one pin, no scroll-wheel zoom, the softened tiles and the attribution. It is shown only when the club has coordinates.
3. **`WhoCanJoin`** (Server): a box in the `chip` tint, `rounded-3xl`. It shows the title "Who can join", the original wording in quotes (or "The directory does not say. Ask the organization." when empty), and one **`TermExplainer`** per term found. When no term is found, there is no "What does this mean?" link (author's decision).
4. **`TermExplainer`**: a `<details>`; its `<summary>` is styled as the coral underlined link "What does this mean?" (with the term name when there are several). The plain explanation opens below and stays open until closed (Req 5.4, 6.9).
5. **`HowToJoin`** (Server): a box in the `coral-tint` colour with the title "How to join".
   - With a link: a full-width `coral-strong` button "Visit the organization's page ›" (`target="_blank" rel="noopener noreferrer"`), with the notes about registration under it when there are any.
   - Without one: "Contact **<organization>** and ask about "<program>"." (prototype copy). No email or phone (Req 5.2, 5.3).
6. **`MoreDetails`**: a `<details>` "More details", closed by default (progressive disclosure, section 8 of `docs/prd.md`). It holds:
   - the schedule as written in the directory;
   - the notes;
   - the library partner;
   - "Also listed in the agency table";
   - "Directory page N", and the link source with its check date.
7. **`SourceLine`**: after a thin divider, an info icon and small `ink-soft` text: "Source: NETLIP directory, Dec. 2025 (link to the PDF). Last checked <date>. Schedules may have changed. Confirm with the organization. These programs do not give certificates for citizenship applications." (Req 5.5, 5.6).

### Prototype reference

`docs/prototype/find-wide-v1.png` is the author's first prototype of the Find page at wide-screen width. It is the **visual reference** (colours, type, shapes, card and map style, copy); the behaviour in this document (mobile-first filters, bottom sheets, map toggle, filter rules) still applies. What is taken from it:

- **Header:** the speech-bubbles logo (a coral bubble with dots, a teal bubble with lines) and "Hello Circle In" on the left. On the right, two nav pills, "Find" and "Ask"; the active one has a light coral tint. On a phone the same header is one row, with a smaller logo.
- **Intro:** the large bubbles illustration and the heading "Find an English club", with the subtitle in `ink-soft`. The prototype's subtitle says "It's free", but one club charges $50 (Bayview Glen), so the subtitle becomes "Practice English with friendly people. Most clubs are free and relaxed."
- **Filter panel:** a white card with `rounded-3xl` and a soft shadow.
  - On wide screens: four labelled pill-shaped selects in one row, "Day: Any day", "Time: Any time", "Area: Anywhere", "Who can join: Everyone". Below them, two outline pills, "More options" (sliders icon) and "Near me" (target icon), and a helper line: "Sorted by closest. Your location stays on this phone."
  - On a phone, the same four filters are the sideways-scrolling pills that open bottom sheets. A "Near me" pill comes first in the row and opens the Area sheet, where "Near me" is the first choice with the privacy line. It was added after the first deploy, because users did not find "Near me" inside "Area".
  - The "Area" filter is the `near` filter: Anywhere, Near me, Near a subway station…, and Online.
- **Results header:** "12 clubs found" in bold, then "Schedules may have changed. Confirm with the organization."
- **Club card:** a white card with `rounded-3xl`; the selected or hovered card has a 2-pixel coral border. It contains:
  - a coloured icon circle: teal open book for libraries, violet church for faith-based, amber people icon for agencies;
  - the program name in bold, then the organization;
  - a row of chips: the type tag in its tint colour, a clock chip ("Thursday · 6:00 PM"), a pin chip with the place, and a shield chip with the who-can-join label;
  - the street address;
  - a small source line: "Source: NETLIP directory, Dec. 2025 · Last checked <date>";
  - a full-width coral "See details ›" button.
- **Pin chip text:** the nearest subway station within 1.5 km ("Near Christie"). Otherwise the district from the address (Scarborough, North York, Etobicoke, East York, York or Toronto), "Online", or "Outside Toronto · <town>". The PDF's area column is not used, because it is unreliable.
- **Map:** a muted, low-saturation basemap. The OpenStreetMap tiles are softened with a CSS filter (`saturate(0.55) brightness(1.05)`) instead of switching providers. Pins are white pills with a 2-pixel border in the club's type colour and the session text ("Mon 1:30 PM"). The selected pin is a coral-strong pill with white text. The zoom buttons stay top left.

### Visual tokens (`app/globals.css`, Tailwind v4 `@theme`)

| Token | Value | Use |
|---|---|---|
| `--color-cream` | `#FFF8F2` | page background |
| `--color-card` | `#FFFFFF` | cards, filter panel (ink-soft on white 7.7:1) |
| `--color-chip` | `#F6E9DF` | neutral chips (clock, pin, shield); ink on chip 12.3:1 |
| `--color-ink` | `#2E2724` | body text (deep warm gray), 13.9:1 on cream |
| `--color-ink-soft` | `#5C514C` | secondary text, 7.3:1 on cream |
| `--color-coral` | `#F2645A` | decorative coral: selected-card border, logo bubble, active nav tint base. Never used behind text |
| `--color-coral-strong` | `#CC4B41` | filled buttons ("See details", "How to join", Map/List) and the selected pin, with **white** text, 4.5:1. The prototype's lighter coral gives white text only 3.1–3.3:1, below the 4.5:1 that Req 6.7 needs for normal-size text, so filled buttons use this slightly deeper coral |
| `--color-coral-text` | `#B83F36` | coral **text** links ("← All clubs", "What does this mean?"): 5.3:1 on cream, 4.6:1 on chip, 4.5:1 on coral-tint. `coral-strong` is not used for text because it is only 3.7–4.3:1 on those backgrounds |
| `--color-coral-tint` | `#FDE3DF` | active nav pill background, "How to join" box; ink text on it |
| `--color-library` / `-tint` | teal `#0F766E` / `#CCF1EC` | library icon circle / tag; text on tint 4.5:1, white on teal 5.5:1 |
| `--color-agency` / `-tint` | amber `#92400E` / `#FDE9C8` | agency; text on tint 6.0:1, white on amber 7.1:1 (the lighter `#B45309` was only 4.2:1 on the tint) |
| `--color-faith` / `-tint` | violet `#6D28D9` / `#EDE4FD` | faith-based; text on tint 5.8:1, white on violet 7.1:1 |

Contrast ratios were computed with the WCAG 2 formula; the contrast unit test keeps them true.

- Tags use the dark colour as text on the light tint, and always include the word (Req 6.5).
- Radius: cards `rounded-3xl`, pills and buttons `rounded-full`.
- Minimum control size: `min-h-11 min-w-11` (44 pixels).
- Focus: `focus-visible:outline-3 outline-offset-2 outline-ink`.
- The dark-mode block from the starter CSS is removed (the design is cream only).

## Data Models

The data models come from the `club-data` spec (`lib/club-schema.ts`); this spec adds only view types.

```typescript
interface Station { name: string; lat: number; lng: number }   // lat 43–44.2, lng -80 to -78.9; name non-empty

type LatLng = { lat: number; lng: number };

interface Filters { /* see lib/filters.ts above; every field optional except the two booleans */ }

interface ClubMatch { club: Club; sessions: Session[]; distanceKm?: number }
```

**Validation Rules:**

- `clubs.json`: `ClubListSchema` (club-data spec). Parsed once per server process; a parse error fails `next build`.
- `ttc-stations.json`: `StationListSchema`, at least one station, unique names.
- `Filters`: built only from fixed choices in the UI, so there is no free-text input except the station search, which only filters the local list.

### Storage Format

No storage. Filters, view mode, the selected club and the reference point live in React state in the open tab. They survive navigation to a detail page and back (React `<Activity>`), and they disappear when the tab closes.

## Error Handling

### Data

| Error Type | Condition | Recovery Strategy |
|------------|-----------|-------------------|
| InvalidData | `clubs.json` or `ttc-stations.json` fails its schema | The build fails with the zod issue path. Fix with `npm run data:verify` |
| UnknownClub | `/club/<id>` is not in the data | `notFound()` renders "Club not found", with a link to Find |

### Browser

| Error Type | Condition | Recovery Strategy |
|------------|-----------|-------------------|
| GeolocationDenied | The user or the browser refuses location | A plain message, then focus moves to the station search |
| GeolocationUnavailable / Timeout | No fix within 10 seconds | The same message and fallback |
| MapLoadFailed | Leaflet chunk or tiles fail to load (offline) | The list keeps working. The map area shows "The map could not load. The list still shows every club." |
| NoMatches | `filterClubs` returns [] | An empty state with "Undo last filter" and "Clear all filters" |

### Recovery Strategies

- **Automatic Retry**: none needed. Static pages and a local filter have nothing to retry; Leaflet retries tiles itself.
- **Fallback State**: the list is always the fallback. The map is an enhancement, never required to find a club.
- **User Notification**: short, plain sentences, with no codes and no blame ("We couldn't…", "You can…").

## Testing Strategy

### Unit Tests (Vitest, fictional clubs only)

- `lib/filters.ts`:
  - each rule in `filterClubs` separately (outside Toronto, online, programType, womenOnly, every cell of the `admitsStatus` table, day, timeOfDay, day + time together, irregular sessions);
  - the time-of-day boundaries (11:59, 12:00, 16:59, 17:00);
  - the sort orders with and without a reference point, including that online and unlocated clubs come last;
  - `distanceKm` on a known pair of points;
  - `daysUntil` wrapping from Sunday to Monday.
- `lib/format.ts`:
  - 12-hour times, including the 12:00 PM and 12:30 AM edges.
  - Biweekly and irregular sessions.
  - Distance rounding.
  - `todayInToronto` near midnight UTC.
  - `placeLabel`: nearest station within 1.5 km, district fallback, Online, and Outside Toronto.
  - `sessionChip`: one session, same time on two days, and "+N more".
- `lib/glossary.ts`: `termsIn` finds "Convention Refugees", "protected person" and "IRCC eligible" case-insensitively, and finds nothing in "Open to all".
- `lib/clubs.ts`: the real data files parse, every club id is unique, and `getClub` returns undefined for an unknown id.
- Colour contrast: a test reads the colour tokens from `app/globals.css` and checks that each text/background pair the design uses is at least 4.5:1 (Req 6.7).

### Integration Tests

- `npm run build` succeeds, prerendering `/` and one page per club (Req 7.3, 7.4).
- Static HTML check: after the build, the prerendered `/club/<a real id>` HTML contains the program name, "NETLIP directory" and no `@` email pattern.

### Test Organization

- Test files: `*.test.ts`, next to the source in `lib/`.
- Framework: Vitest (already set up).
- Screen behaviour (bottom sheets, map toggle, 320-pixel layout, keyboard use) is checked by hand in the browser at 320, 390 and 1280 pixels at each checkpoint. Component tests with a DOM library are left out to keep the 2-day plan.

## Requirement Coverage

| Requirement | Covered by |
|---|---|
| 1 Filters | `FilterBar`, `BottomSheet`, `NearChooser`, `ResultSummary`, `lib/filters.ts` |
| 2 Cards | `ClubCard`, `ClubList`, `lib/format.ts`, sort in `filterClubs` |
| 3 Map | `ClubMap`, `MapToggle`, `FindView` layout |
| 4 Near me and privacy | `NearChooser`, `StationSearch`, geolocation on tap only, state-only storage |
| 5 Detail page | `app/club/[id]/page.tsx`, detail components, `lib/glossary.ts`, `not-found.tsx` |
| 6 Mobile-first look and access | Tailwind base = phone, `lg:` = wide, tokens, 44-pixel targets, `<details>`, focus styles, `next/dynamic` map |
| 7 Verified data | `lib/clubs.ts` (zod at build), shared `lib/filters.ts`, `generateStaticParams` |
