# Hello Circle In: Product Requirements Document (prototype)

Nov 14, 2026 · @Marie

## 1. Overview and reusable prompt

Hello Circle In is a calm, plain-language web app that helps a newcomer to Toronto find an English conversation club they can actually attend, and ask a chatbot about it. It is not a settlement-services portal, a class registration system, or a social network.

**Reusable prompt, filled in for this project**

> I want to build a web app. The primary users are newcomers to Toronto who want to practice English, working from their phone or a library computer. Today they struggle to find a conversation club because the information is spread across PDFs and separate websites, and many clubs require a residency status that people only discover after arriving. Users should be able to find a club by day, time, area and eligibility, and ask a chatbot questions like "What's on Wednesday evening near Bloor?". Core workflows: filter the list, see clubs on a map, ask the chatbot, open a club's details. Display: organization, program, who can join, day and time, format, address, area, source and last-verified date. Start with pages: Find, Club detail, Ask. The interface should feel welcoming, friendly and lively. Use a warm cream background, a coral main action and a different color for each type of club, very rounded shapes, colored icons, a friendly rounded font, club cards on the left and a map on the right on a computer, and large tap targets. Avoid cold or corporate looks, jargon and gamification. Do not include accounts, registration, immigration advice, staff names, or any email addresses or phone numbers. Prioritize finding the right club quickly over showing every detail. Before building, identify unclear requirements and ask no more than five essential questions.

## 2. User and persona

The primary user is an adult newcomer in Toronto who is learning English and wants low-pressure practice with other people. They search on a phone, often between other tasks, and read English at a basic level.

- They do not know which organizations run clubs, or that libraries, agencies and churches all do.

- They do not know up front whether they qualify, because many clubs ask for permanent resident, convention refugee or protected person status.

- They want an answer they can act on this week, not a long list to study.

A settlement worker helping a client is a secondary user; the prototype is designed for the newcomer first.

## 3. Problem and desired outcomes

Club information exists, but it is hard to use. The most complete source, the NETLIP directory (Dec. 2025), counts 92 conversation circles from 28 settlement agencies, 39 at 38 library branches, 50 from 28 faith-based organizations and 15 run through the Library Settlement Partnership. The PDF has only three tables (agencies, libraries, faith-based organizations): the partnership programs sit inside the library table, marked "LSP" or with a partner organization. Its cover counts appear to include each schedule, while a table row can hold several schedules or programs. It is a PDF, so it cannot be searched by day, time or area, and some schedules may have changed since it was published.

The author lived this problem on arriving in Canada: the information was scattered, and it was hard to know which club to join.

The app should help a user quickly answer:

- Which clubs can I go to on a day and time that suits me?

- Which are near me, or online?

- Am I eligible, and what does the requirement mean?

- How do I join?

**Target efficiency:** a user should be able to find a suitable club in under one minute.

## 4. Core workflows

Users should be able to complete these interactions in the prototype:

1.  Filter clubs by day, time of day, area, in person or online, and who can join.

2.  See the filtered clubs as a list and on a map near them (if they do not share their location, type a subway station or postal code).

3.  Ask the chatbot a question in plain English and get real clubs from the data.

4.  Open a club and read who can join, when and where it meets, and how to join.

5.  See the source and the last-verified date on every club.

Calendar export, accounts and registration are not part of this prototype.

## 5. Pages and data

Build only these three pages for the first version.

| Page | Primary decision | What it shows first |
|----|----|----|
| Find | Which club can I go to this week? | Four filters (day, time of day, area or near me, who can join), the list of matching clubs as cards, and a map beside the list (a toggle on a phone) |
| Club detail | Is this club right for me, and how do I join? | Organization and program, who can join, day and time, address or online, how to join, source and last-verified date |
| Ask | Which clubs answer my question? | One text box, a few example questions, and answers made of real clubs with links to their detail pages |

**Data model.** One record per club, taken from the NETLIP PDF. Contact people are not stored.

**What counts as a club:** one program at one place (or online), with a list of its sessions. A card, a map pin and a detail page each show one club; the day and time filters check whether any of its sessions match.

- Split a PDF row into separate clubs when the level, the place or the format changes (for example, a beginner and an intermediate group, or an in-person and a virtual version).

- Keep one club when only the day or time changes for the same group (for example, "Mondays and Wednesdays" is one club with two sessions).

- When the same club appears in two tables (for example, an agency circle held at a library branch), store it once and keep both sources.

- Include every program in the PDF, including formal ESL classes and clubs outside Toronto; label them so users can tell them apart.

| Field | Notes |
|----|----|
| Organization | As written in the source |
| Program name | As written in the source |
| Source section | Settlement agency, library or faith-based organization (the PDF's three tables) |
| Who can join | Original wording kept, plus a simple category for filtering |
| Day and time | Original wording kept, plus a list of sessions (day, start time, end time, how often) for filtering |
| Format and place | In person (address) or virtual |
| Program type | Conversation circle or ESL class, so cards can be labeled and filtered |
| Outside Toronto | Yes or no, taken from the address (for example, Oakville, Richmond Hill or Port Elgin); shown as a label on the card |
| How to join | In this order: the website or registration link from the source; if there is none, the organization's official website (for a library, the branch page on tpl.ca); only if no official page can be found, "Contact the organization". No emails or phone numbers |
| Link source | "From the NETLIP directory" or "Added from the organization's official website", with the date the link was checked |
| Area | As listed in the source; may be blank or inconsistent, so the map places clubs by address |
| Source and last verified | "NETLIP directory, Dec. 2025" and the date the row was last checked |
| Library partner | The partner organization for a library club, if any (Library Settlement Partnership) |
| Also listed in | Other tables where the same club appears, so it is shown only once |
| Source page | PDF page number, to check the record by hand |

**Not stored:** staff names, and any email address or phone number, including an organization's general ones.

**Sample data.** The prototype uses the real, public club rows from the NETLIP directory with attribution, minus staff names, emails and phone numbers. For any screenshot or test that needs made-up data, use fictional organizations.

## 6. Visual and UX direction

Create a friendly, lively tool for someone reading English as a second language, in the spirit of a travel-booking app: warm, rounded and colorful, never a government portal or a dashboard.

**The interface should feel:** welcoming, friendly, lively, clear, trustworthy.

- **Background:** warm cream (about \#FFF8F2)

- **Main action:** coral (about \#F2645A), used for the primary button and the selected map pin

- **Club types:** each type has its own color for its icon circle and tag: teal for libraries, amber for settlement agencies, violet for faith-based organizations

- **Text:** deep warm gray with high contrast, never light gray on a colored background

- **Shapes:** very rounded cards, pills for filters and tags, rounded buttons

- **Icons and illustration:** a colored icon in a circle on every club, and one small friendly illustration of two speech bubbles in the page header

- **Type:** a friendly rounded sans-serif (Nunito or similar), large and readable, with short sentences and everyday words

- **Layout on a computer:** a row of filter pills on top, club cards on the left and a map on the right; map pins show the day and time, and the selected club is highlighted

- **Layout on a phone:** the card list fills the screen, with a button to switch to the map

- **Touch targets:** large enough for a phone

**Avoid:** cold or corporate looks, gradients, stock photos, icons with no meaning, dense tables on small screens, gamified streaks or badges, and legal or settlement jargon without a plain explanation.

Color is never the only way to tell club types apart: every tag also carries the word (Library, Agency, Faith-based).

## 7. Scope, privacy and responsible AI

**Out of scope for this prototype**

- Accounts or login

- Registering for a club or booking a seat

- Immigration or legal advice

- Staff names, and any email address or phone number (of staff or of the organization)

- Collecting data from other websites (a later phase)

- Translated interface and chatbot in other languages (a later phase)

- General-information answers about LINC, CLB or the library card (a later phase)

- WhatsApp or calendar export

**Data and privacy principles**

- The source is named on every club: NETLIP directory, 2nd edition, Dec. 2025, with a link to it.

- Staff names, emails and phone numbers are removed from the data before the app uses it.

- No accounts and no stored chats: the conversation lives only in the open page.

- Location is read in the browser to sort clubs by distance and is not saved or sent anywhere else.

- The page says that schedules may have changed since December 2025 and should be confirmed with the organization.

- Before any public launch, ask NETLIP and the organizations for permission.

**How the AI is used, and its guardrails**

AI does two jobs. First, it reads the PDF and turns each program into a club record with its sessions. Second, it turns a question like "What's on Wednesday evening near Bloor?" into filters on that table. It never writes club facts of its own, and it never makes up a link: official website links that the PDF does not include are added by hand and checked.

- The chatbot answers only with clubs that exist in the table, and links each one to its detail page.

- If nothing matches, it says so and suggests the closest options, instead of guessing.

- It shows eligibility in the original wording and says to confirm with the organization.

- Questions about immigration status or legal rights get a short message pointing to an authorized professional or a settlement agency.

- Where it can be wrong: a misread row from the PDF, an outdated schedule, or a misunderstood question. These are checked as described in section 10.

## 8. Progressive disclosure

Before building any page, name its one primary decision and sort every field as essential now or earns its place later.

| Page | Primary decision | Essential now | Earns its place later (behind "More options" or a detail page) |
|----|----|----|----|
| Find | Which club can I go to this week? | Day, time of day, area or near me, who can join; the list of clubs and the map | In person or online, conversation circle or ESL class, women-only, club language, season dates |
| Club detail | Is this right for me, and how do I join? | Program, who can join, day and time, place, how to join | Source wording, source section, last-verified details |
| Ask | Which clubs answer my question? | Text box, three example questions, answers as clubs | Why a club matched, the filters the chatbot used |

**Rules**

- Show no more than three equal-weight actions at the top of a page.

- Keep each visible group to roughly four to seven controls.

- Explain terms such as "Convention Refugee" or "Protected Person" behind a "What does this mean?" link, not in the main text.

- Do not show the full filter set on the first screen; reveal "More options" on request.

- Remember which sections the user expanded, and never collapse one the user opened.

## 9. Build and review

**Assumptions**

- The first version is in English only; other languages come later.

- The club data comes only from the NETLIP directory (Dec. 2025) and its schedules are not yet verified.

- No emails or phone numbers are stored, so "how to join" uses the website or registration link from the source, or else the organization's official website (for libraries, the branch page on tpl.ca).

- Most users are on a phone browser.

- The demo link is shared with a small group, not published openly.

**Open questions (no more than five)**

1.  When is the demo, and how long is the time limit?

2.  Which AI model will read the PDF and power the chatbot, and who covers its cost?

3.  Does the first version use only the NETLIP PDF, or also the Toronto Public Library events feed?

4.  Where will the demo be hosted, and who will receive the link?

5.  Do we contact NETLIP for permission before the demo or after it?

**After building, summarize**

- What functionality was included.

- What was intentionally excluded.

- What assumptions were made.

- How progressive disclosure was applied.

- How privacy was protected.

- The three most important decisions needed before the next version.

## 10. How we will test it

Each check below is tied to something the judges look at, so the demo can show evidence and not only claims.

| Check | How | Passes when | Judged area |
|----|----|----|----|
| Clubs extracted correctly | Count clubs and sessions by table; compare sessions with the cover totals (92 agency, 39 library, 50 faith-based) and the library clubs with a partner with the 15 partnership programs; check 20 random clubs by hand against the PDF page | The counts match or each difference is explained, and any error found in the sample is fixed and listed | Use of AI; data |
| Chatbot answers correctly | Write 10 or more questions with the expected answer before testing, such as "What's on Wednesday evening near Bloor?", "Which clubs are online on Saturdays?", "Can a refugee claimant join?" | The answers match, and the failures are counted and reported | Working prototype; use of AI |
| Chatbot says "I don't know" | Ask for a day or area with no club, and ask an immigration question | It says there is no match, or points to a professional, and invents nothing | Responsible building |
| Speed | Time 3 to 5 people finding a club for a given day | Most finish in under one minute | Problem and user |
| Real users | 2 or 3 newcomers try it and say what confuses them | Their comments are written down and the top fix is made | Problem and user; impact |
| Pitch | Five-minute story with a live demo and a list of honest "not yet" answers | It fits the time and the demo runs live | Pitch and Q&A |

Honest "I don't know yet" answers to prepare: how many schedules have changed since December 2025, how the app will keep data current, and whether NETLIP will give permission.
