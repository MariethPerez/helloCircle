# Hello Circle In: decisions already made

This file records the decisions made before writing specs. Read it together with `docs/prd.md`, and do not ask again about anything settled here. When this file and `docs/prd.md` disagree, this file wins.

Last updated: Nov 30, 2026.

## Timebox

- The demo is in **2 days**. Prefer the simplest working option every time.
- Work is split into three specs, built in this order:
  1. `club-data`: PDF to `data/clubs.json`, checks, and coordinates.
  2. `find-and-detail`: the Next.js app, the Find page, the Club detail page, the map, and the first deploy.
  3. `ask-chatbot`: the `/api/ask` route, the Ask page, and the chatbot checks.
- Cut first if time runs short: postal-code search, tests with real newcomers, hand-added official links for every club, and extra "More options" filters. These become honest "not yet" answers in the pitch.

## Stack

- **Next.js (App Router) + React + TypeScript + Tailwind CSS**, in one project.
- **Deploy on Vercel** from GitHub. The Anthropic API key is a Vercel environment variable and never reaches the browser.
- **No database.** The club data is a static file, `data/clubs.json`, kept in git. No accounts, no saved chats, no forms.
- **Map:** Leaflet with OpenStreetMap tiles (free, no key).
- **Font:** Nunito via `next/font`. Visual rules are in section 6 of `docs/prd.md`.
- **Scripts:** TypeScript, run with `npx tsx scripts/<name>.ts`. No Python in this prototype.
- **Learning goal:** the author knows Python and is learning TypeScript. Keep code simple and readable, add short comments at the key points, and explain each new file in plain words, comparing it to Python when that helps.

## Source data

- The source is `NETLIP.pdf` in the repo root: "Environmental Scan of English Conversation Circle (ECC) in Toronto, 2nd edition, Dec. 2025", 43 pages, text-based (not scanned).
- It has **three tables**: settlement agencies (pages 4–22), Toronto Public Library branches (pages 23–30) and faith-based organizations (pages 31–39). The 15 Library Settlement Partnership programs are inside the library table, marked "LSP" or by the "In Partnership with" column.
- The cover counts (92 agency, 39 library, 50 faith-based, 15 partnership) appear to count schedules, not table rows. A rough hand count of rows is about 81 agency, 39 library and 41 faith-based.
- Columns differ by table:
  - The agency table has an Eligibility column.
  - The library table has no eligibility column, and adds "In Partnership with".
  - The faith-based table has "Program Description" (level, age, cost) instead of eligibility.
- The "Area" column is unreliable: it can be "GTA", "Toronto", "Worldwide", blank, a ward name, or plainly wrong (for example, Parkdale Library listed as "York South Weston"). **Place clubs on the map by address, not by area.**
- Some in-person rows have no address (for example TNG, Warden Woods, COSTI CLB 5-8). Mark these clearly and do not guess an address.
- Known duplicates across tables:
  - The Salvation Army appears in both the agency and faith-based tables.
  - CultureLink circles appear as agency rows and as library rows (Bloor-Gladstone, Mount Dennis, Forest Hill, New Toronto, Daniel G. Hill).
  - The YMCA's "Let's Speak English" is the same club as the Toronto Reference Library LSP circle.
- The PDF says these programs **do not issue certificates and cannot be used as proof for citizenship applications**. The app should say so where it helps, including in the chatbot.

## What counts as a club

- **A club is one program at one place (or online), with a list of its sessions.** A card, a map pin and a detail page each show one club. The day and time filters match a club when any of its sessions match.
- Split a PDF row into separate clubs when the **level, place or format** changes (for example, Salvation Army Beginner and Intermediate, or ACSA in-person and virtual).
- Keep **one club** when only the day or time changes for the same group ("Mondays and Wednesdays" is one club with two sessions).
- When the same club appears in two tables, **store it once** and record both sources in `alsoListedIn`.
- **Include every program in the PDF**, including formal ESL classes and clubs outside Toronto (Oakville, Thornhill, Richmond Hill, Port Elgin). Label them with `programType` and `outsideToronto`.
- Keep the original wording of eligibility and schedule as well as the normalized fields.
- Irregular schedules (bi-weekly, "2nd and 4th Wednesday", "Monday–Thursday", "TBD", "Per request", "Time and dates vary", seasonal) keep their original text. Normalize what is clear, and set a `frequency` or a note for the rest; never invent a time.

## Privacy

- **Store no email addresses and no phone numbers at all**, neither staff nor general organization ones. **Store no staff names.**
- **How to join**, in this order:
  1. The website or registration link from the PDF.
  2. If there is none, the organization's official website (for a library, the branch page on tpl.ca), added by hand and checked.
  3. Only if no official page can be found, "Contact the organization".
- `linkSource` records "From the NETLIP directory" or "Added from the organization's official website", with the date the link was checked. Never make up a URL.
- Location from the browser is used only in the browser to sort by distance. The "near a subway station" option uses a local `data/ttc-stations.json` file, so no typed location is sent to any service.

## AI architecture

- **No RAG in this prototype.** The club data is one small structured table, so structured filters are more accurate than retrieval. RAG may come in a later phase, for general questions about LINC, CLB or the library card. Nothing for it is built now: no embeddings, no vector database, no Python service.
- **PDF extraction** is done with Claude Code during development. The output is `data/clubs.json`, checked by `scripts/verify-data.ts` and by hand against the PDF pages.
- **Chatbot: question to filters.**
  1. `/api/ask` sends the question to Claude and gets back fixed search fields: day, time of day, near a station or online, who can join, program type, women only. (Updated 2026-12-01 in `specs/ask-chatbot/design.md`: structured output with a zod schema instead of a `search_clubs` tool, because the model fills the fields once; the guarantee is the same.)
  2. The server runs the filters on `clubs.json` with the **same function** as the Find page (`lib/filters.ts`).
  3. The app (not Claude) writes the short answer sentence from the filters and the number of matches. The club cards shown to the user are built from the JSON by club id, not from model text.
  4. If nothing matches, the chatbot says so and suggests the closest options. For an immigration or legal question, it gives a fixed message pointing to an authorized professional or a settlement agency.
  5. The provider code lives in its own folder (`server/ai/`), so a new provider, or later a document search for RAG, can be added as a new file. (Updated 2026-12-01: the earlier plan was a tool module in `lib/tools/`.)
- **Model:** `claude-haiku-5-5` with low effort (changed from Opus on 2026-12-01: the task only fills a few fields, and Haiku is faster and much cheaper). It is one constant, so it can be switched to `claude-opus-5-5` if the eval shows too many misses. Use the official `@anthropic-ai/sdk` package.
- **Replaceable AI provider** (decided 2026-12-01). The rest of the app talks only to a small contract in `server/ai/`, never to a provider's SDK directly:
  - `server/ai/types.ts`: the `AiProvider` interface, whose one job is to turn a question into search parameters.
  - `server/ai/anthropic.ts`: the provider used now, with the official SDK.
  - `server/ai/rules.ts`: plan B without AI. It reads days, times of day and station names from the question with simple rules, so the Ask page still works with no API key, after a provider error or when a free quota runs out.
  - `server/ai/index.ts`: picks the provider from the `AI_PROVIDER` environment variable (`anthropic` or `rules`) and falls back to `rules` when the key is missing.
  - Other providers (Gemini in AI Studio, Groq, …) are **not built now**. Adding one later means adding one file that implements `AiProvider` with that provider's official SDK, and changing `AI_PROVIDER` in Vercel. Free tiers may use the questions to improve their products, so the Ask page would need to say so.
  - The API key lives only in `.env.local` and in Vercel's environment variables, never in git or in the chat.
- Chats are not stored. The conversation lives only in the open page.

## Future phases (not built yet)

Recorded on 2026-12-01 so the next phase starts from these ideas. None of this is built in the prototype.

- **More sources and a database.**
  - The goal is to bring together clubs from many sources, such as the Toronto Public Library events feed, settlement agencies and community groups.
  - When there is more than one source, or clubs are edited from an admin page, move from `data/clubs.json` to a database (for example Supabase/Postgres, which has a free plan).
  - Each club already records `source`, `sourcePage` and `lastVerified`, so the data shape is ready for this.
- **RAG for general questions.**
  - Use RAG for questions such as "What is LINC?", "What is a CLB level?" or "How do I get a library card?", answered from official documents with citations.
  - Clubs stay on structured filters, which are more accurate than retrieval for "What's on Wednesday?".
  - The chatbot would then have two paths: club search (today) and document search (RAG).
- **Next.js and Python together, joined by the database.**
  - **Next.js** stays the only app that answers users: pages, `/api/ask`, and the RAG search at question time. Calling Claude, creating embeddings through an API and querying pgvector in Supabase all work from TypeScript.
  - **Python** prepares the documents offline, either by hand or as a scheduled job such as GitHub Actions. It reads PDFs and official pages, cleans them, cuts them into chunks, creates embeddings and stores them in Supabase with pgvector. It can also run answer-quality evals.
  - The two never call each other: Python writes to the database and Next.js reads from it. This avoids a second server to deploy and keep awake.
  - Add a Python server (FastAPI) only if a question ever needs something that exists only in Python at answer time, such as a custom ML model. That is not the case today.

## Data shape (target)

```ts
type Club = {
  id: string;                    // stable slug, e.g. "tno-thorncliffe-ecc"
  organization: string;          // as written in the source
  program: string;               // as written in the source
  section: "agency" | "library" | "faith";
  libraryPartner?: string;       // Library Settlement Partnership partner
  alsoListedIn: string[];        // other tables where this club appears
  programType: "conversation" | "esl_class" | "other";
  eligibilityOriginal: string;   // original wording (empty if the table has none)
  eligibilityCategory: string;   // simple category used by the filter
  format: "in_person" | "virtual" | "hybrid";
  address?: string;
  lat?: number; lng?: number;    // from scripts/geocode.ts
  outsideToronto: boolean;
  areaOriginal?: string;         // as listed; not used for the map
  scheduleOriginal: string;      // original wording
  sessions: { day: "mon"|"tue"|"wed"|"thu"|"fri"|"sat"|"sun"; start?: string; end?: string; frequency: "weekly"|"biweekly"|"monthly"|"irregular" }[];
  notes?: string;                // season, cost, level, women-only, age, etc.
  howToJoinUrl?: string;
  linkSource?: string;
  sourcePage: number;            // PDF page
  source: "NETLIP directory, 2nd edition, Dec. 2025";
  lastVerified?: string;         // date the record was last checked
};
```

The `club-data` spec may refine this shape, but it must keep the rules above.

## Checks that must pass

- `npx tsx scripts/verify-data.ts`:
  - Prints clubs and sessions per table and compares sessions with the cover counts.
  - Fails if any email address or phone number is found.
  - Prints 20 random clubs with their PDF page for a hand check.
- `npm run build` succeeds.
- `npx tsx scripts/eval-chat.ts` runs 10 or more questions with expected answers, including "no match" and immigration questions. It reports passes and failures, and fails if a returned club id is not in `clubs.json`.
- On a phone, using the Vercel deploy, a user can find a club for a given day in under one minute.
