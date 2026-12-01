# Requirements Document

## Introduction

Find and Detail are the first two pages of Hello Circle In. They help a newcomer to Toronto, usually on a phone and reading English at a basic level, decide which English conversation club they can go to this week and how to join it. The pages are **mobile first**: every screen is designed and tested first at phone width, and the computer layout is an enhancement of the phone layout, not the other way round. The pages read only the static files built by the `club-data` spec (`data/clubs.json` and `data/ttc-stations.json`); there are no accounts and no database, and nothing the user does is stored or sent anywhere. The rules come from `docs/prd.md` and `docs/decisions.md`; where they differ, `docs/decisions.md` wins.

## Glossary

- **Hello_Circle_App**: The Next.js web app that serves the Find_Page and the Club_Detail_Page.
- **Find_Page**: The home page (`/`), where users filter clubs and see them as Club_Cards and on the Club_Map.
- **Club_Detail_Page**: The page for one Club (`/club/[id]`).
- **Club**: One record in `data/clubs.json`: one program at one place, or online, with a list of Sessions.
- **Session**: One day and time when a Club meets.
- **Filter_Bar**: The row of filter pills at the top of the Find_Page.
- **Club_Card**: The summary of one Club in the list on the Find_Page.
- **Club_Map**: The map on the Find_Page that shows in-person Clubs with coordinates as pins.
- **Reference_Point**: The place the user wants to be near: the browser location the user chose to share, or a subway Station the user picked.
- **Station**: One entry in `data/ttc-stations.json`, a Toronto subway station with coordinates.
- **Status_Choice**: The user's answer to "Who can join?": permanent resident or protected person, refugee claimant, or another status.
- **Phone_Width**: A screen narrower than 1024 pixels; the base layout. The smallest supported width is 320 pixels.
- **Wide_Screen**: A screen 1024 pixels wide or more; the enhanced layout.

## Requirements

### Requirement 1

**User Story:** As a newcomer, I want to narrow the list by day, time of day, place and who can join, so that I only see clubs I can actually attend.

#### Acceptance Criteria

1. THE Filter_Bar SHALL show four filters on the first screen: day, time of day (morning, afternoon, evening), near (me, a Station, or online), and who can join.
2. WHEN the user selects a day, THE Find_Page SHALL show only Clubs with at least one Session on that day.
3. WHEN the user selects a time of day, THE Find_Page SHALL show only Clubs with at least one Session that starts in that period (morning before 12:00, afternoon 12:00–16:59, evening 17:00 or later), and on the selected day when a day is also selected.
4. WHEN the user selects a Status_Choice, THE Find_Page SHALL hide Clubs whose eligibility category does not admit that status.
5. WHEN the user selects "Online", THE Find_Page SHALL show only virtual and hybrid Clubs.
6. WHERE the user opens "More options", THE Filter_Bar SHALL offer program type (conversation circle or ESL class), women-only, and "include clubs outside Toronto", which is off by default.
7. IF no Club matches the selected filters, THEN THE Find_Page SHALL say so in plain words and offer a button that clears the last filter the user changed.

### Requirement 2

**User Story:** As a newcomer, I want each club summarized in a card I can understand quickly, so that I can compare clubs without opening each one.

#### Acceptance Criteria

1. THE Club_Card SHALL show the program name, the organization, a type tag with both a color and a word (Library, Agency or Faith-based), the matching Session days and times, the place label (nearest station, district or "Online"), a short who-can-join label, and a "See details" link. WHILE the screen is a Wide_Screen, it SHALL also show the street address, the source and last-checked date, and a full-width "See details" button. At Phone_Width the card is compact so that two to three Clubs fit on one screen, and the whole card opens the Club_Detail_Page (author's decision after the first phone review).
2. WHERE a Club is outside Toronto, THE Club_Card SHALL show an "Outside Toronto" label.
3. WHERE a Club is an ESL class, THE Club_Card SHALL show an "ESL class" label.
4. WHILE a Reference_Point is set, THE Find_Page SHALL sort the Club_Cards by distance from it, with online and unlocated Clubs after the located ones, and SHALL show each in-person Club's distance in kilometres.
5. WHILE no Reference_Point is set, THE Find_Page SHALL sort the Club_Cards by the next Session day starting from today.
6. THE Find_Page SHALL show the number of matching Clubs above the list.
7. WHEN the user selects a Club_Card, THE Hello_Circle_App SHALL open that Club's Club_Detail_Page.

### Requirement 3

**User Story:** As a newcomer, I want to see the clubs on a map, so that I can tell which ones are close to where I live or travel.

#### Acceptance Criteria

1. WHILE the screen is at Phone_Width, THE Find_Page SHALL show the Club_Cards full width as the default view, with a fixed "Map" / "List" button at the bottom of the screen, within thumb reach, that switches between the list and a full-screen Club_Map.
2. WHILE the screen is a Wide_Screen, THE Find_Page SHALL show the Club_Cards on the left and the Club_Map on the right, and SHALL hide the "Map" / "List" button.
3. THE Club_Map SHALL show one pin for each matching Club that has coordinates, labeled with its next Session day and time from zoom level 13 on; below that zoom, where labels would overlap, it SHALL show a dot in the Club's type colour and a "Zoom in to see the times" hint.
4. WHEN the user selects a pin or hovers over a Club_Card, THE Club_Map SHALL highlight that Club's pin in coral.
5. THE Club_Map SHALL show the "© OpenStreetMap contributors" attribution.
6. WHILE matching Clubs are online or have no coordinates, THE Club_Map SHALL show a note with how many matching Clubs are not on the map.

### Requirement 4

**User Story:** As a newcomer, I want to find clubs near me without giving away my location, so that I feel safe using the app.

#### Acceptance Criteria

1. WHEN the user chooses "Near me", THE Hello_Circle_App SHALL ask the browser for the user's location only at that moment.
2. IF the browser location is denied or unavailable, THEN THE Find_Page SHALL explain this in plain words and offer the Station picker instead.
3. WHEN the user types in the Station picker, THE Find_Page SHALL suggest Stations from `data/ttc-stations.json` whose names contain the typed text.
4. THE Hello_Circle_App SHALL keep the Reference_Point only in the open page and SHALL NOT store it or send it to any server or service.
5. WHEN the user clears the Reference_Point, THE Find_Page SHALL return to sorting by the next Session day.
6. THE Find_Page SHALL show, next to the "Near me" choice and before the browser asks for permission, the line "We use your location only to sort clubs by distance. It stays on this phone."

### Requirement 5

**User Story:** As a newcomer, I want one page with everything I need about a club, so that I can decide whether it is right for me and how to join.

#### Acceptance Criteria

1. THE Club_Detail_Page SHALL show, in this order, the program name, the organization, the type tag, every Session day and time with its time of day, the place (street address with a small map and an "Open in maps" link, or "Online"), who can join in the original wording, how to join, and the source, as in the prototype `docs/prototype/detail-wide-v1.png`.
2. WHERE the Club has a join link, THE Club_Detail_Page SHALL show it as the main coral button, full width at Phone_Width, opening in a new tab.
3. IF the Club has no join link, THEN THE Club_Detail_Page SHALL show "Contact the organization" with the organization's name, and SHALL show no email address or phone number.
4. WHERE the who-can-join wording mentions Convention Refugee, Protected Person, Permanent Resident, Refugee Claimant, IRCC eligible, CLB or LINC, THE Club_Detail_Page SHALL offer a "What does this mean?" link that shows a short plain-language explanation, and SHALL NOT show the link when the wording has none of these terms.
5. THE Club_Detail_Page SHALL show the source ("NETLIP directory, 2nd edition, Dec. 2025", with a link to it) and the last-verified date, and SHALL show the PDF page number under "More details".
6. THE Club_Detail_Page SHALL say that schedules may have changed since December 2025 and should be confirmed with the organization, and that these programs do not give certificates for citizenship applications.
7. IF the club id in the address does not exist, THEN THE Hello_Circle_App SHALL show a "Club not found" page with a link back to the Find_Page.
8. WHERE the user opens "More details", THE Club_Detail_Page SHALL show the original schedule wording, the notes, the library partner, the other tables that list the Club, and the directory page number.

### Requirement 6

**User Story:** As a newcomer who reads English at a basic level, I want a warm, simple and easy-to-tap interface that is made for my phone, so that I can use it calmly between other tasks.

#### Acceptance Criteria

1. THE Hello_Circle_App SHALL define its styles for Phone_Width first and add Wide_Screen changes only as enhancements (mobile-first CSS: base styles without a media query, wider layouts with `min-width` breakpoints).
2. WHILE the screen is 320 pixels wide, THE Hello_Circle_App SHALL show every page without horizontal scrolling and without cut-off text or buttons.
3. WHILE the screen is at Phone_Width, THE Filter_Bar SHALL show the four filters as one row of pills that the user can swipe sideways, and each pill SHALL open its choices in a panel from the bottom of the screen.
4. THE Hello_Circle_App SHALL use running text (sentences and paragraphs) of at least 16 pixels, compact card details of at least 15 pixels and labels of at least 14 pixels, and SHALL NOT disable browser zoom.
5. THE Hello_Circle_App SHALL use a warm cream background, coral for the main action, teal for library, amber for agency and violet for faith-based Clubs, and the Nunito font, as described in section 6 of `docs/prd.md` and shown in the prototype `docs/prototype/find-wide-v1.png`.
6. THE Hello_Circle_App SHALL give every button, pill and link a tap target of at least 44 by 44 pixels.
7. THE Hello_Circle_App SHALL keep a text contrast ratio of at least 4.5:1 against its background.
8. THE Hello_Circle_App SHALL show at most three equal-weight actions at the top of a page.
9. WHEN the user expands a section ("More options", "What does this mean?", "More details"), THE Hello_Circle_App SHALL keep it open until the user closes it.
10. THE Hello_Circle_App SHALL be usable with a keyboard alone, with a visible focus outline on every interactive element.
11. WHILE the Find_Page loads on a phone, THE Hello_Circle_App SHALL show the Club_Cards before the Club_Map code has loaded, so that the map never delays the list.

### Requirement 7

**User Story:** As the project author, I want the pages to be built from the checked data files, so that what users see always matches the verified data.

#### Acceptance Criteria

1. THE Hello_Circle_App SHALL read Clubs only from `data/clubs.json`, validated with `ClubListSchema` from `lib/club-schema.ts` at build time.
2. THE Hello_Circle_App SHALL use one shared filtering module (`lib/filters.ts`) for the Find_Page, so that the chatbot spec can reuse the same rules.
3. THE Hello_Circle_App SHALL build each Club_Detail_Page as a static page at build time.
4. THE Hello_Circle_App SHALL build with `npm run build` without errors.
