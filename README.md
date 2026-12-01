# Hello Circle In

Hello Circle In helps newcomers to Toronto find free English conversation clubs in one place, on their phone.

**Live demo:** https://hello-circle-omega.vercel.app (best on a phone)

The goal is to bring together clubs from many sources: libraries, settlement agencies and community groups. This first version uses one source, the NETLIP directory of English conversation circles (December 2025).

## What works today

- **Find:**
  - 146 clubs and 187 weekly sessions.
  - Filters for day, time of day, near a subway station or your location, online, and who can join (for example, refugee claimants).
  - A list and a map.
  - A detail page for each club, with its schedule and how to join.
- **Ask:**
  - Type a question in plain English, such as "What's on Wednesday evening near Bloor?", and get real club cards.
  - If nothing matches, it shows close options and says which filter it dropped.
  - Immigration or legal questions get a fixed message that points to a licensed consultant, a lawyer or a settlement agency.

## Architecture

```mermaid
flowchart LR
  subgraph Prep["Data prep (once, offline)"]
    PDF[NETLIP PDF] --> J[(data/clubs.json<br/>data/ttc-stations.json)]
    S[scripts/<br/>verify · geocode] --> J
  end

  subgraph Browser
    FIND["Find page<br/>filters · list · map"]
    ASK["Ask page<br/>question box"]
  end

  subgraph Server["Server (Vercel)"]
    API["/api/ask"] --> AQ[server/ask.ts]
    AQ --> P{AI provider}
    P --> ANT[Anthropic<br/>Claude Haiku]
    P -. no key, error<br/>or 10 s .-> RUL[Rules<br/>no AI]
    AQ --> F
  end

  J --> F[lib/filters.ts<br/>one filter for both pages]
  FIND --> F
  ASK -->|question| API
  API -->|real clubs| ASK
```

- **No database yet:** for now, about 150 clubs that are only read fit in one checked JSON file in the repo, validated with zod at build time. A database (for example Supabase/Postgres) will be added when clubs come from several sources or are edited from an admin page.
- **One filter for both pages:** Find and Ask use the same `lib/filters.ts`, so they always agree.
- **Mostly static:** Find and the club pages are built ahead of time. Only `/api/ask` runs on the server for each question, which keeps the API key there.

### Folders

```
app/            pages: Find (/), club detail (/club/[id]), Ask (/ask), and the API (/api/ask)
components/     UI: find/, detail/, ask/, and the shared ClubCard
lib/            code shared by the browser and the server: types, filters, formatting
server/         server-only code: answerQuestion and the AI providers (server/ai/)
data/           clubs.json and ttc-stations.json
scripts/        data checks, geocoding and the Ask eval
specs/          requirements → design → tasks for each feature
docs/           product requirements and decisions
```

### How Ask works

```
question → AI fills search fields → the same filter as Find → real clubs from data/clubs.json
```

- The AI (Claude Haiku 5.5) only chooses filters from fixed lists: day, time of day, station, online, status, program type and women only.
- The app writes the answer sentence and builds every card from the data, so the AI cannot invent a club.
- The AI provider is replaceable:
  - `server/ai/types.ts` defines the contract;
  - adding another provider (Gemini, Groq…) means adding one file;
  - a rules-based provider answers when there is no API key, the AI fails, or the AI takes more than 10 seconds.

## Privacy

- Questions are not saved or logged; only the question text is sent to the AI.
- The data has no staff names, emails or phone numbers. The source PDF is not in this repo.
- The API key is read only on the server and never reaches the browser.

## Run it locally

You need Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY, or leave it empty to use the rules provider
npm run dev            # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests (no API key, no network) |
| `npm run build` | Production build; also validates the data files |
| `npm run eval:ask` | 12 known questions through Ask, with the rules provider (free) |
| `npm run eval:ask -- --provider anthropic` | The same 12 questions with Claude (asks before spending) |

**Results today:**
- 205 tests pass.
- The Ask evaluation passes 12/12 with Claude and 12/12 with the rules provider.

## Not yet

- **One source:** only the NETLIP directory so far. Other sources, such as the Toronto Public Library events feed, are planned. Each club already records its source and when it was last checked, so new sources can go into the same data.
- **Updates:** the data does not update itself, and there is no admin page to edit clubs.
- **Postal codes:** there is no postal-code search; you can search near a subway station or near your location.
- **Language and chat:** English only. Ask answers each question on its own, with no follow-up chat.

## Built with

- **Next.js 16 for both frontend and backend**, with TypeScript and Tailwind CSS, deployed on Vercel:
  - **Frontend:** the pages in `app/` and the components in `components/`.
  - **Backend:** the API route `app/api/ask/route.ts` and the server-only code in `server/`.

  **Why Next.js instead of Python (Flask or FastAPI):**
  - One project and one deploy for the pages and the API, instead of two apps to connect.
  - The interactive parts (filters, map, chat) need JavaScript in the browser anyway.
  - The API key stays on the server.
  - Vercel's free plan does not put the app to sleep; free Python hosts often take 30–60 seconds to wake up, which is risky in a live demo.
- Leaflet with OpenStreetMap for the map.
- The Anthropic SDK with structured output for Ask.
- zod to validate the data, and Vitest for the tests.

The project was planned with specs (requirements → design → tasks) in `specs/`. The main decisions are in `docs/decisions.md`.

## Data source

Club information comes from the NETLIP English conversation circles directory (December 2025). Always confirm with the organization before you go.
