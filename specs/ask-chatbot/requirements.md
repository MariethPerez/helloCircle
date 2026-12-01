# Requirements Document

## Introduction

Ask is the third page of Hello Circle In. A newcomer types a question in plain English, such as "What's on Wednesday evening near Bloor?", and gets back real clubs from `data/clubs.json` as cards that link to their detail pages. The AI only turns the question into search filters; the clubs, their facts and their links always come from the data, through the same filtering module as the Find page (`lib/filters.ts`). The AI provider is replaceable: Anthropic is used now, and a rules-based plan B answers when there is no API key, the provider fails or a quota runs out. Like the other pages, Ask is mobile first, stores nothing, and gives no immigration advice. The rules come from `docs/prd.md` and `docs/decisions.md`; where they differ, `docs/decisions.md` wins.

## Glossary

- **Ask_Page**: The page at `/ask`, with the question box, the example questions and the answers.
- **Ask_API**: The server endpoint (`/api/ask`) that receives a question and returns an Answer.
- **Question**: The text the user types, in plain English.
- **Search_Params**: The filters read from a Question: day, time of day, near a Station or online, who can join, program type, women only, and include outside Toronto. They map onto the Find page's `Filters`.
- **AI_Provider**: The module that turns a Question into Search_Params or says that it is an immigration or legal question. One contract, several implementations.
- **Anthropic_Provider**: The AI_Provider that uses Claude through the official Anthropic SDK.
- **Rules_Provider**: The AI_Provider that reads days, times of day, station names and a few keywords with simple rules, without AI.
- **Answer**: What the Ask_API returns: a short sentence, the Search_Params it used, the matching Club ids, and whether the matches are exact or close options.
- **Club_Card**: The card from the Find page (`components/ClubCard.tsx`), reused on the Ask_Page.
- **Immigration_Message**: The fixed text shown for immigration or legal questions.

## Requirements

### Requirement 1

**User Story:** As a newcomer, I want to type a question and see clubs that answer it, so that I can find a club without learning how the filters work.

#### Acceptance Criteria

1. THE Ask_Page SHALL show one question box, a send button and three example questions that the user can tap to ask them.
2. WHEN the user sends a Question, THE Ask_Page SHALL show the Question, a short answer sentence and the matching Clubs as Club_Cards, each linking to its Club_Detail_Page.
3. WHILE the Ask_API is working, THE Ask_Page SHALL show a plain "Looking for clubs…" message and SHALL keep the question box usable after the Answer arrives.
4. THE Ask_Page SHALL show at most five Club_Cards per Answer, sorted with the Find page's rules, and a "Show all N" button that shows the rest on the same page WHEN there are more (changed in the design: the Find page cannot open with filters from a link).
5. WHERE the user opens "Why these clubs?", THE Ask_Page SHALL show the Search_Params that were used, in plain words (for example "Wednesday · Evening · Near Bloor-Yonge").
6. THE Ask_Page SHALL keep earlier Questions and Answers on the page until it is closed or reloaded, and SHALL treat each Question on its own (no follow-up context).
7. THE Ask_Page SHALL follow the Find page's style and mobile-first rules (Req 6 of `specs/find-and-detail`), and the header's "Ask" link SHALL be enabled.

### Requirement 2

**User Story:** As the project author, I want the AI to only choose filters, so that no club fact shown to users is invented.

#### Acceptance Criteria

1. WHEN the Ask_API receives a Question, THE AI_Provider SHALL return Search_Params whose values come only from fixed lists (days, times of day, Station names from `data/ttc-stations.json`, status choices, program types).
2. THE Ask_API SHALL find the Clubs with `filterClubs` from `lib/filters.ts` and SHALL build every Club_Card from `data/clubs.json` by Club id.
3. THE Ask_Page SHALL NOT show any club name, time, address, eligibility or link written by the AI.
4. IF the AI_Provider returns a value outside the fixed lists, THEN THE Ask_API SHALL drop that value and continue with the rest.
5. THE answer sentence SHALL be built by the app from the Search_Params and the number of matches, not written by the AI.

### Requirement 3

**User Story:** As a newcomer, I want an honest answer when nothing matches, so that I do not waste a trip.

#### Acceptance Criteria

1. IF no Club matches the Search_Params, THEN THE Ask_API SHALL say so in plain words and SHALL relax one filter at a time (time of day, then day, then the Station) until some Clubs match.
2. WHEN the Answer shows relaxed matches, THE Ask_Page SHALL label them "Close options" and SHALL say which filter was dropped.
3. IF the Question contains no filter the AI_Provider can read, THEN THE Ask_Page SHALL say it did not understand and SHALL show the three example questions again.
4. WHERE a Club_Card is shown, THE Ask_Page SHALL show its who-can-join label and the line "Confirm with the organization before you go."

### Requirement 4

**User Story:** As a newcomer, I want to be pointed to the right people for immigration questions, so that I do not rely on an app for advice it cannot give.

#### Acceptance Criteria

1. WHEN the AI_Provider marks a Question as an immigration or legal question (for example "Can I get PR if I join a club?" or "Will this help my refugee claim?"), THE Ask_Page SHALL show the Immigration_Message and SHALL NOT give any advice of its own.
2. THE Immigration_Message SHALL say that Hello Circle In cannot answer immigration or legal questions and SHALL point to an authorized immigration consultant or lawyer, or a settlement agency, without email addresses or phone numbers.
3. WHERE the Question asks who can join a club (for example "Can a refugee claimant join?"), THE Ask_API SHALL treat it as a search with a status filter, not as an immigration question.

### Requirement 5

**User Story:** As the project author, I want the AI provider to be replaceable and the page to keep working without it, so that I can change providers later and the demo never depends on one service.

#### Acceptance Criteria

1. THE Ask_API SHALL talk to providers only through the `AiProvider` contract in `server/ai/types.ts`.
2. THE Ask_API SHALL choose the AI_Provider from the `AI_PROVIDER` environment variable (`anthropic` or `rules`).
3. IF `AI_PROVIDER` is `anthropic` and the API key is missing, THEN THE Ask_API SHALL use the Rules_Provider.
4. IF the Anthropic_Provider fails or takes longer than 10 seconds, THEN THE Ask_API SHALL answer with the Rules_Provider and SHALL return which provider answered.
5. THE API key SHALL be read only on the server, from `.env` or `.env.local` (both gitignored) or Vercel's environment variables, and SHALL NOT reach the browser or git.

### Requirement 6

**User Story:** As a newcomer, I want my questions to stay private, so that I feel safe asking.

#### Acceptance Criteria

1. THE Ask_API SHALL NOT store Questions or Answers, and SHALL NOT write the Question text to the server logs.
2. THE Ask_API SHALL send the Question to the AI provider only, without the user's location or any other data.
3. THE Ask_Page SHALL show under the question box the line "Your question is sent to an AI service to find clubs. It is not saved."
4. IF a Question is empty or longer than 300 characters, THEN THE Ask_API SHALL reject it with a plain message and SHALL NOT call the AI provider.

### Requirement 7

**User Story:** As the project author, I want to test the chatbot with known questions, so that I can report honestly how well it works.

#### Acceptance Criteria

1. THE project SHALL include an eval script (`scripts/eval-ask.ts`) with at least 10 questions written before testing, each with the expected Search_Params or the expected Immigration_Message, including at least one with no match and two immigration questions.
2. WHEN the eval script runs, THE script SHALL run every question through the chosen AI_Provider and the filtering, and SHALL print each pass or failure and the total.
3. THE eval script SHALL check that every Club id in every Answer exists in `data/clubs.json`.
4. THE Rules_Provider and the answer-building logic SHALL have unit tests that run with `npm test` and need no API key.
