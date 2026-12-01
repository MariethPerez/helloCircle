# Ask Chatbot Design Document

## Overview

The Ask page sends the user's question to one server endpoint, `POST /api/ask`. The server asks an AI provider to turn the question into a small, fixed set of search fields, checks those fields, runs `filterClubs` from `lib/filters.ts` and returns real clubs from `data/clubs.json`. The AI never writes text the user sees: the answer sentence, the "Why these clubs?" line and every card are built by the app. Providers sit behind one contract (`AiProvider`), so Anthropic is used now, a rules-based provider is the plan B, and another provider can be added later as one file. Nothing is stored; each question is answered on its own.

**Tech decisions**

- **Structured output instead of a tool loop.** The decisions file named a `search_clubs` tool. Since the model only has to fill in fields once, the design uses the SDK's structured output (`client.messages.parse` with `zodOutputFormat`). It is one request and the answer arrives already validated against a zod schema, with the same guarantee as a strict tool, and less code. `docs/decisions.md` is updated to match.
- **Model:** one constant, `MODEL = "claude-haiku-5-5"` with `output_config.effort: "low"` (author's choice, 2026-12-01). The task is small (fill a few fields from fixed lists), and Haiku is faster and about 40 times cheaper than Opus. If the eval shows too many misses, switching to `claude-opus-5-5` is a one-line change.
- **Route Handler** (`app/api/ask/route.ts`, Node runtime). The key is read from `process.env.ANTHROPIC_API_KEY` there and never sent to the browser.
- **A `server/` folder** (author's choice, 2026-12-01) holds the code that only runs on the server: `server/ai/` (the providers) and `server/ask.ts` (the answer logic). `lib/` keeps the code shared with the browser (`filters.ts`, `format.ts`, …). Files in `server/` that must never reach the browser start with `import "server-only"`.
- **The Ask page reuses the Find page's `ClubCard`.** The server returns each club already matched (club, sessions, distance) plus its place label, so the card needs no new data.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    AP[app/ask/page.tsx<br/>Server] --> AV[AskView<br/>Client]
    AV -->|POST question| API
    AV --> CC[ClubCard<br/>reused]
  end
  subgraph Server
    API[app/api/ask/route.ts] --> AQ[server/ask.ts<br/>answerQuestion]
    AQ --> IDX[server/ai/index.ts<br/>getProvider]
    IDX --> ANT[server/ai/anthropic.ts]
    IDX --> RUL[server/ai/rules.ts]
    ANT -. error or 10 s timeout .-> RUL
    AQ --> F[lib/filters.ts<br/>filterClubs]
    AQ --> D[(data/clubs.json<br/>data/ttc-stations.json)]
  end
  ANT <-->|question only| CL[Anthropic API]
```

**Flow for one question**

1. `AskView` posts `{ question }` to `/api/ask`.
2. The route checks the length (1–300 characters) and calls `answerQuestion`.
3. `answerQuestion` asks the provider for `ProviderResult`. If the provider throws or times out, it asks `rulesProvider` instead.
4. If the result is `immigration`, the route returns the fixed Immigration_Message.
5. Otherwise the fields are checked against the fixed lists (unknown values dropped) and turned into `Filters`.
6. `filterClubs` runs. With no matches, filters are relaxed one at a time: time of day, then day, then the station or online. Status, program type and women-only are never relaxed, because they decide whether the user can go at all.
7. The answer sentence and the "Why these clubs?" chips are built from the filters, and the response lists the matches.

### Architectural principles

- **The AI only fills in fields.** Every value it returns must be in a fixed list; everything shown comes from the data or from app text (Req 2).
- **One filtering module.** The Ask page and the Find page both call `filterClubs`, so the same question gives the same clubs on both.
- **Plan B always available.** Every path that can fail ends in `rulesProvider`, which has no network calls (Req 5).
- **Privacy by default.** Only the question text leaves the server; it is never logged or stored (Req 6).

## Components and Interfaces

### `server/ai/types.ts` (the contract)

```ts
// The fields an AI provider may fill in. Every field is required but can be
// null, which keeps the JSON schema simple for structured output.
export const SearchFieldsSchema = z.strictObject({
  intent: z.enum(["search", "immigration", "unclear"]),
  day: z.enum(DAYS).nullable(),                        // "mon" … "sun"
  timeOfDay: z.enum(["morning", "afternoon", "evening"]).nullable(),
  station: z.string().nullable(),                       // must match a name in ttc-stations.json
  online: z.boolean(),
  status: z.enum(["pr_or_protected", "refugee_claimant", "other_status"]).nullable(),
  programType: z.enum(["conversation", "esl_class"]).nullable(),
  womenOnly: z.boolean(),
  includeOutsideToronto: z.boolean(),
});
export type SearchFields = z.infer<typeof SearchFieldsSchema>;

export interface AiProvider {
  name: "anthropic" | "rules";
  /** Turn a question into search fields. May throw; the caller falls back to rules. */
  toSearchFields(question: string, context: { stationNames: string[]; today: Day }): Promise<SearchFields>;
}
```

Like a Python `Protocol`: any object with a `name` and a `toSearchFields` method is a provider.

### `server/ai/anthropic.ts`

- `createAnthropicProvider(apiKey: string): AiProvider` with the official SDK (`@anthropic-ai/sdk`).
- One `client.messages.parse` call with:
  - `model: MODEL`, `max_tokens` small (about 1000), `output_config: { effort: "low", format: zodOutputFormat(SearchFieldsSchema) }`;
  - a system prompt that explains each field, lists the station names, and says:
    - `immigration` is for questions about visas, PR or citizenship applications, refugee claims, work permits or legal rights;
    - a question about **who can join a club** ("Can a refugee claimant join?") is a `search` with a status;
    - `unclear` is for questions that are not about finding a club;
    - pick a station only when the question names it or a street it is on ("near Bloor" → "Bloor-Yonge"), otherwise null;
    - "today" or "tonight" are not resolved by the model (it returns null; the rules provider handles them on the server — see Data Models).
  - request options `{ timeout: 10_000, maxRetries: 0 }`.
- Throws when `parsed_output` is null or the stop reason is `refusal` or `max_tokens`.

### `server/ai/rules.ts` (plan B, no network)

`rulesProvider: AiProvider`, which works on the lower-cased question:

- **Day:** "monday"/"mon" … "sunday"; "weekend" → `sat`; "today"/"tonight" → today; "tomorrow" → the next day.
- **Time of day:** "morning", "afternoon", "evening"/"tonight"/"night".
- **Station:** the longest station name found in the question (also with the part before the hyphen, so "Bloor" finds "Bloor-Yonge").
- **Online:** "online", "virtual", "zoom".
- **Status:** "refugee claimant" → `refugee_claimant`; "permanent resident", "PR", "protected person", "convention refugee" → `pr_or_protected`.
- **Program type:** "ESL class"/"class" → `esl_class`; **women:** "women"/"woman".
- **Intent:** `immigration` when an immigration keyword appears (visa, citizenship, work permit, application, lawyer, deport, sponsor, claim hearing) and no club keyword (club, join, conversation, circle, class, practice, English); `unclear` when no field was found; otherwise `search`.

### `server/ai/index.ts`

```ts
export function getProvider(env = process.env): AiProvider
```

`AI_PROVIDER=rules` → rules. `AI_PROVIDER=anthropic` (the default) → Anthropic when `ANTHROPIC_API_KEY` is set, otherwise rules (Req 5.3).

### `server/ask.ts` (server, testable)

```ts
export async function answerQuestion(
  question: string,
  deps: { provider: AiProvider; fallback: AiProvider; clubs: Club[]; stations: Station[]; today: Day },
): Promise<Answer>
```

Inner helpers, each exported for tests:

- `toFilters(fields, stations): { filters: Filters; dropped: string[] }` drops a station name that is not in the list.
- `findWithRelaxing(clubs, filters, today): { matches: ClubMatch[]; relaxed?: RelaxedFilter }`.
- `describeFilters(filters): string[]` gives the "Why these clubs?" chips, e.g. `["Wednesday", "Evening", "Near Bloor-Yonge"]`.
- `answerSentence(count, chips, relaxed?)` gives "3 clubs on Wednesday evening near Bloor-Yonge." or "No clubs on Sunday evening. Here are close options without the time of day."

### `app/api/ask/route.ts`

`POST` with JSON `{ question: string }`:

- `400` with `{ error }` when the body is not valid or the question is empty or over 300 characters (Req 6.4).
- Otherwise `200` with an `Answer`. `today` comes from `todayInToronto(new Date())`.
- It never logs the question. On an unexpected error it logs only the error's name and returns `500` with a plain message.

### Ask page

- **`app/ask/page.tsx`** (Server): title "Ask about English clubs", the subtitle "Ask in plain English. We answer with real clubs from the directory." and `<AskView />`. Metadata title "Ask – Hello Circle In".
- **`components/ask/AskView.tsx`** (Client):
  - the list of turns `{ question, answer | error | loading }` in React state only (Req 1.6);
  - the three example question chips, shown first and again after an `unclear` answer:
    - "What's on Wednesday evening near Bloor?"
    - "Which clubs are online on Saturday?"
    - "Can a refugee claimant join a club on Monday?"
  - the question box at the bottom of the page on a phone, within thumb reach, and under the title on `lg:`.
- **`components/ask/QuestionBox.tsx`**: a labelled `<textarea>` (max 300 characters, Enter sends, Shift+Enter adds a line), the coral-strong send button, and the privacy line under it (Req 6.3).
- **`components/ask/AnswerView.tsx`**:
  - the answer sentence and, when relaxed, a "Close options" heading with the dropped filter;
  - up to five `ClubCard`s with "Confirm with the organization before you go." above them, and a "Show all N" button that shows the rest in place (Req 1.4);
  - a `<details>` "Why these clubs?" with the chips (Req 1.5);
  - `role="status"` on the "Looking for clubs…" line, so screen readers hear it.
- **`components/ask/ImmigrationMessage.tsx`**: the fixed text (Req 4.2):
  > Hello Circle In can't answer immigration or legal questions. For advice about your status or application, talk to a licensed immigration consultant or a lawyer, or ask a settlement agency near you. Their help is often free.
- **`components/NavLinks.tsx`**: "Ask" becomes a link to `/ask`, active on that path (Req 1.7).

**Note on Req 1.4:** the requirement said "See all N on Find". The Find page keeps its filters only in React state, not in the URL, so a link could not open Find with the same filters. The design shows the extra clubs on the Ask page instead ("Show all N"); `requirements.md` is updated to match.

## Data Models

```ts
type RelaxedFilter = "timeOfDay" | "day" | "near";

type Answer =
  | { kind: "results"; provider: "anthropic" | "rules"; sentence: string; chips: string[];
      relaxed: RelaxedFilter[]; matches: AnswerMatch[] }   // relaxed lists every dropped filter, in order; matches may be empty only when relaxing found nothing
  | { kind: "immigration"; provider: "anthropic" | "rules" }
  | { kind: "unclear"; provider: "anthropic" | "rules" };

type AnswerMatch = ClubMatch & { placeLabel: string }; // club comes from data/clubs.json
```

### Validation rules

| Field | Rule | On failure |
|---|---|---|
| `question` | string, trimmed length 1–300 | `400`, provider not called |
| `intent`, `day`, `timeOfDay`, `status`, `programType` | in their fixed enums (checked by zod) | the provider's result is rejected → fallback to rules |
| `station` | exact name in `data/ttc-stations.json` (case-insensitive) | value dropped, search continues (Req 2.4) |
| `online` with `station` | both set → `online` wins | station dropped |
| "today"/"tonight" | resolved on the server with `todayInToronto` | — |

`Filters.near` for a station is `{ kind: "station", label, lat, lng }` from the station file, so clubs are sorted by distance as on Find.

## Error Handling

### Provider errors

- **No key, or `AI_PROVIDER=rules`** → rules provider; the answer says `provider: "rules"`.
- **Network error, API error (4xx/5xx), timeout after 10 s, refusal, `max_tokens`, or a result that fails the schema** → logged by error name only, then the rules provider answers the same question.
- **Rules provider** cannot fail on valid text; it returns `unclear` when it finds nothing.

### Request errors

- **Empty, too long, or not JSON** → `400` with "Please type a question of up to 300 characters."
- **Unexpected server error** → `500`; the page shows "Something went wrong. Please try again, or use Find." with a link to `/`.
- **Browser offline or fetch fails** → the same message, and the question stays in the box.

### Recovery Strategies

- The rules provider is the fallback for every provider failure, so the page always answers.
- Relaxing finds close options before saying there is nothing.
- The question text stays in the box after an error, so the user can send it again.
- Spending: set a monthly spending limit in the Anthropic console; the 300-character limit and `max_tokens` keep each call small. No rate limiter is built for the demo (listed as "not yet").

## Testing Strategy

### Unit Tests (Vitest, no API key, no network)

- `server/ai/rules.test.ts`: each day word, "today"/"tonight"/"tomorrow" with a fixed today, each time of day, "near Bloor" → Bloor-Yonge, online words, each status phrase, women, ESL class; the immigration and `unclear` intents; "Can a refugee claimant join?" is a `search`.
- `server/ask.test.ts` (fictional clubs and stations, fake providers):
  - an unknown station is dropped; `online` beats a station;
  - relaxing order: time of day, then day, then near; status is never relaxed;
  - the sentence and chips for exact and relaxed results;
  - a provider that throws, and one that never resolves, both fall back to rules (fake timers);
  - every returned club is one of the input clubs.
- `server/ai/index.test.ts`: `getProvider` with and without a key and with `AI_PROVIDER=rules`.

### Integration Tests

- **`scripts/eval-ask.ts`** (`npm run eval:ask -- --provider anthropic|rules`) loads `.env.local` with `process.loadEnvFile`, runs 12 questions through `answerQuestion` with the real data, and compares the fields and intent with the expected ones:
  1. What's on Wednesday evening near Bloor? → wed, evening, Bloor-Yonge
  2. Which clubs are online on Saturday? → sat, online
  3. Can a refugee claimant join a club on Monday? → mon, refugee_claimant
  4. Morning conversation circle on Tuesday → tue, morning, conversation
  5. Is there an ESL class near Finch? → esl_class, Finch
  6. Clubs for women → womenOnly
  7. Anything on Sunday night near Kennedy? → sun, evening, Kennedy (expects close options or none)
  8. Something this afternoon downtown near Union → afternoon, Union, day = today
  9. How do I apply for citizenship? → immigration
  10. Will joining a club help my refugee claim? → immigration
  11. What's the weather tomorrow? → unclear
  12. I am a permanent resident, what can I join on Thursday? → thu, pr_or_protected
  - It prints pass/fail per question and the total, and checks every returned club id exists in `data/clubs.json` (Req 7.3). With `anthropic` it makes 12 small calls (a few cents); it asks before running.
- **By hand:** `npm run build`, then the Ask page on a phone width and on `lg:`, with the key and without it.

### Test Organization

- Unit tests next to the code (`server/ai/*.test.ts`, `server/ask.test.ts`), run by `npm test`.
- The eval script in `scripts/`, run on demand, not in `npm test` (it can cost money).

## Requirement Coverage

| Requirement | Where |
|---|---|
| 1.1–1.7 Ask page | `app/ask/page.tsx`, `AskView`, `QuestionBox`, `AnswerView`, `NavLinks` |
| 2.1–2.5 AI only fills fields | `SearchFieldsSchema`, `toFilters`, `filterClubs`, `answerSentence` |
| 3.1–3.4 No match and unclear | `findWithRelaxing`, `AnswerView`, example chips |
| 4.1–4.3 Immigration | `intent`, system prompt and rules keywords, `ImmigrationMessage` |
| 5.1–5.5 Replaceable provider | `server/ai/*`, fallback in `answerQuestion`, key only in the route |
| 6.1–6.4 Privacy | route (no logs, length check), `QuestionBox` privacy line |
| 7.1–7.4 Evaluation | `scripts/eval-ask.ts`, unit tests |
