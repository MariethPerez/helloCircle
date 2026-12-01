# Requirements Document

## Introduction

Club Data turns the NETLIP directory PDF into one clean, checked data file that the Hello Circle In app reads: `data/clubs.json`, with one record per club, its sessions, and map coordinates. It solves the problem that the directory is a 43-page PDF that cannot be searched by day, time or place, and it lets the team show evidence that the data is correct and private. The rules come from `docs/prd.md` and `docs/decisions.md`; where they differ, `docs/decisions.md` wins.

## Glossary

- **Source_PDF**: `NETLIP.pdf`, the "Environmental Scan of English Conversation Circle (ECC) in Toronto", 2nd edition, Dec. 2025, 43 pages, with three tables (agency, library, faith-based).
- **Source_Table**: One of the three tables in the Source_PDF: agency (pages 4–22), library (pages 23–30) or faith-based (pages 31–39).
- **Club**: One program at one place, or online, with a list of its Sessions.
- **Session**: One day and time when a Club meets, with how often it meets (weekly, biweekly, monthly or irregular).
- **Club_Dataset**: The file `data/clubs.json` that holds every Club record.
- **Verify_Script**: The script `scripts/verify-data.ts`, run with `npx tsx`, that checks the Club_Dataset.
- **Geocode_Script**: The script `scripts/geocode.ts`, run with `npx tsx`, that adds coordinates to Clubs with an address.
- **Station_Dataset**: The file `data/ttc-stations.json` that lists Toronto subway stations with their coordinates.
- **Contact_Detail**: Any email address, phone number or staff name.
- **Join_Link**: The web address a user follows to learn how to join a Club.

## Requirements

### Requirement 1

**User Story:** As a newcomer, I want each club listed once with its own details, so that I can compare clubs without reading the PDF.

#### Acceptance Criteria

1. THE Club_Dataset SHALL contain one Club record for each program at each place found in the Source_PDF.
2. WHEN a Source_PDF row lists groups that differ in level, place or format, THE Club_Dataset SHALL store each group as a separate Club.
3. WHEN a Source_PDF row lists one group that meets on several days or times, THE Club_Dataset SHALL store one Club with one Session for each day.
4. THE Club_Dataset SHALL include Clubs that are formal ESL classes.
5. THE Club_Dataset SHALL include Clubs located outside Toronto.
6. WHEN a Club's address is outside the City of Toronto, THE Club_Dataset SHALL mark the Club with `outsideToronto` set to true.

### Requirement 2

**User Story:** As a newcomer, I want to filter clubs by day, time of day, format and who can join, so that I find one I can attend this week.

#### Acceptance Criteria

1. THE Club_Dataset SHALL store, for each Club, the schedule wording exactly as written in the Source_PDF.
2. THE Club_Dataset SHALL store, for each Club, the eligibility wording exactly as written in the Source_PDF, or an empty value when the Source_Table has none.
3. WHEN a schedule states a day and a time, THE Club_Dataset SHALL store a Session with that day, its start time and its end time in 24-hour format.
4. IF a schedule gives no exact day or time (for example "TBD", "Per request" or "Time and dates vary"), THEN THE Club_Dataset SHALL store the Club with a Session frequency of "irregular" and no invented time.
5. THE Club_Dataset SHALL store, for each Club, a format of in person, virtual or hybrid, a program type of conversation, ESL class or other, and an eligibility category for filtering.

### Requirement 3

**User Story:** As a newcomer, I want each club to appear only once, even when the PDF lists it in two tables, so that the list and the map are not confusing.

#### Acceptance Criteria

1. WHEN the same Club appears in two Source_Tables, THE Club_Dataset SHALL store it as one record.
2. WHEN a Club is stored once for two Source_Tables, THE Club_Dataset SHALL list the other Source_Table in the Club's `alsoListedIn` field.
3. WHERE a library Club runs with a Library Settlement Partnership partner, THE Club_Dataset SHALL store the partner's name in the Club's `libraryPartner` field.
4. THE Club_Dataset SHALL store, for each Club, the Source_PDF page number on which it appears.

### Requirement 4

**User Story:** As a staff member of a listed organization, I want my personal details left out, so that the app does not spread my contact information.

#### Acceptance Criteria

1. THE Club_Dataset SHALL contain no email address.
2. THE Club_Dataset SHALL contain no phone number.
3. THE Club_Dataset SHALL contain no staff name.
4. WHEN the Source_PDF gives a website or registration link for a Club, THE Club_Dataset SHALL store that link as the Club's Join_Link with the link source "From the NETLIP directory".
5. IF the Source_PDF gives no website or registration link for a Club, THEN THE Club_Dataset SHALL store either an official organization web page that was checked by hand, with the link source "Added from the organization's official website", or no Join_Link.

### Requirement 5

**User Story:** As the project author, I want an automatic check of the data, so that I can show the judges evidence that the extraction is correct and private.

#### Acceptance Criteria

1. WHEN the Verify_Script runs, THE Verify_Script SHALL print the number of Clubs and the number of Sessions for each Source_Table.
2. WHEN the Verify_Script runs, THE Verify_Script SHALL print the Session counts next to the Source_PDF cover counts of 92 agency, 39 library and 50 faith-based, and the count of library Clubs with a partner next to the cover count of 15.
3. IF the Verify_Script finds an email address or a phone number in the Club_Dataset, THEN THE Verify_Script SHALL print each match and exit with a non-zero code.
4. IF the Verify_Script finds a Club record with a missing required field, THEN THE Verify_Script SHALL print the Club id and exit with a non-zero code.
5. WHEN the Verify_Script runs, THE Verify_Script SHALL print 20 randomly chosen Clubs with their Source_PDF page numbers for a hand check.

### Requirement 6

**User Story:** As a newcomer, I want in-person clubs to appear in the right place on the map, so that I can see which ones are near me.

#### Acceptance Criteria

1. WHEN the Geocode_Script runs, THE Geocode_Script SHALL add a latitude and a longitude to each in-person or hybrid Club that has an address.
2. THE Geocode_Script SHALL place Clubs using the address and SHALL NOT use the area wording from the Source_PDF.
3. THE Geocode_Script SHALL send at most one request per second to the geocoding service.
4. IF the Geocode_Script cannot find coordinates for an address, THEN THE Geocode_Script SHALL list that Club id and leave its coordinates empty.
5. WHEN the Geocode_Script runs again, THE Geocode_Script SHALL skip Clubs that already have coordinates.

### Requirement 7

**User Story:** As a newcomer who does not share my location, I want to choose a nearby subway station, so that I can see the closest clubs without my location leaving my device.

#### Acceptance Criteria

1. THE Station_Dataset SHALL list each Toronto subway station with its name, its latitude and its longitude.
2. THE Station_Dataset SHALL be a static file in the repository, so that the app needs no external service to find a station.
