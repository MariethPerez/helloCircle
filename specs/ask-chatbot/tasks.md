# Implementation Plan

- [x] 1. Create the provider contract and the rules provider
- [x] 1.1 Create `server/ai/types.ts`
  - `SearchFieldsSchema` (zod strict object: intent, day, timeOfDay, station, online, status, programType, womenOnly, includeOutsideToronto; nullable instead of optional) and the `SearchFields` type
  - The `AiProvider` interface (`name`, `toSearchFields(question, { stationNames })`)
  - _Requirements: 2.1, 5.1_

- [x] 1.2 Create `server/ai/rules.ts`
  - `rulesProvider` with the keyword rules from the design: days (and "weekend", "today", "tonight", "tomorrow" with a `today` passed in the context), times of day, the longest station name (also the part before the hyphen), online words, status phrases, ESL class, women
  - Intent: `immigration` for immigration keywords without a club keyword; `unclear` when no field was found; otherwise `search`
  - _Requirements: 4.1, 4.3, 5.3_

- [x] 1.3 Write unit tests for the rules provider
  - `server/ai/rules.test.ts`: each day word, today/tonight/tomorrow with a fixed today, each time of day, "near Bloor" → Bloor-Yonge, online, each status phrase, women, ESL class, the immigration and unclear intents, and "Can a refugee claimant join?" as a search
  - _Requirements: 4.3, 7.4_

- [x] 2. Implement the answer logic
- [x] 2.1 Create `server/ask.ts`
  - `toFilters(fields, stations)`: maps fields to `Filters`, drops an unknown station, `online` wins over a station, resolves the station to a `ReferencePoint`
  - `findWithRelaxing(clubs, filters, today)`: `filterClubs`, then drops time of day, then day, then near, until something matches; never drops status, program type or women only
  - `describeFilters(filters)` (chips) and `answerSentence(count, chips, relaxed?)`
  - `answerQuestion(question, deps)`: calls the provider with a 10-second limit, falls back to the rules provider on any error, returns `Answer` (`results`, `immigration` or `unclear`) with the provider name and each match's `placeLabel`
  - _Requirements: 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 5.4_

- [x] 2.2 Write unit tests for the answer logic
  - `server/ask.test.ts` with fictional clubs and stations and fake providers: unknown station dropped, online beats station, relaxing order, status never relaxed, sentence and chips for exact and relaxed results, a throwing provider and a never-resolving provider (fake timers) both fall back to rules, every returned club is one of the input clubs
  - _Requirements: 2.2, 2.4, 3.1, 3.2, 5.4, 7.4_

- [x] 3. Checkpoint - Verify all tests pass
  - Run `npm test` and `npx tsc --noEmit`
  - Address any failures before continuing

- [x] 4. Add the Anthropic provider and the endpoint
- [x] 4.1 Install the SDK and create `server/ai/anthropic.ts`
  - `npm install @anthropic-ai/sdk`
  - `createAnthropicProvider(apiKey)`: `client.messages.parse` with `MODEL = "claude-haiku-5-5"`, `output_config: { effort: "low", format: zodOutputFormat(SearchFieldsSchema) }`, small `max_tokens`, the system prompt from the design with the station names, request options `{ timeout: 10_000, maxRetries: 0 }`
  - Throws when `parsed_output` is null or the stop reason is `refusal` or `max_tokens`
  - _Requirements: 2.1, 4.1, 4.3, 5.4, 6.2_

- [x] 4.2 Create `server/ai/index.ts` with tests
  - `getProvider(env)`: `AI_PROVIDER=rules` → rules; `anthropic` (default) → Anthropic when `ANTHROPIC_API_KEY` is set, otherwise rules
  - `server/ai/index.test.ts`: with and without a key, and with `AI_PROVIDER=rules` (no network)
  - _Requirements: 5.2, 5.3, 7.4_

- [x] 4.3 Create `app/api/ask/route.ts`
  - `POST { question }`: `400` for invalid JSON or a question that is empty or over 300 characters (provider not called); otherwise `answerQuestion` with `getProvider()`, `rulesProvider`, the data and `todayInToronto(new Date())`
  - Never logs the question; on an unexpected error logs only the error's name and returns `500` with a plain message
  - Add `.env.example` with `AI_PROVIDER=anthropic` and an empty `ANTHROPIC_API_KEY=` (no real key), and allow it in `.gitignore` (`!.env.example`)
  - _Requirements: 5.5, 6.1, 6.2, 6.4_

- [x] 5. Checkpoint - Verify all tests pass
  - Run `npm test`, `npx tsc --noEmit` and `npm run build`
  - Address any failures before continuing

- [x] 6. Build the Ask page
- [x] 6.1 Create the page, the question box and the turn list
  - `app/ask/page.tsx` (Server): title, subtitle, metadata, `<AskView />`
  - `components/ask/AskView.tsx` (Client): turns in React state only, the three example question chips (shown first and after an `unclear` answer), "Looking for clubs…" with `role="status"`, the error message with a link to Find, the question kept in the box after an error
  - `components/ask/QuestionBox.tsx`: labelled textarea (max 300, Enter sends, Shift+Enter new line), coral-strong send button, the privacy line; bottom of the screen on a phone, under the title on `lg:`
  - _Requirements: 1.1, 1.2, 1.3, 1.6, 3.3, 6.3_

- [x] 6.2 Create the answer view and the immigration message
  - `components/ask/AnswerView.tsx`: the answer sentence, "Close options" with the dropped filter, "Confirm with the organization before you go.", up to five reused `ClubCard`s and "Show all N", the `<details>` "Why these clubs?" with the chips
  - `components/ask/ImmigrationMessage.tsx` with the fixed text from the design
  - _Requirements: 1.2, 1.4, 1.5, 3.2, 3.4, 4.1, 4.2_

- [x] 6.3 Enable the Ask link
  - `components/NavLinks.tsx`: "Ask" becomes a link to `/ask`, with `aria-current` on that path
  - _Requirements: 1.7_

- [x] 7. Checkpoint - Verify all tests pass
  - Run `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build`
  - Address any failures before continuing

- [x] 8. Write the eval script
  - `scripts/eval-ask.ts` and the `eval:ask` script in `package.json`: `--provider anthropic|rules`, loads `.env.local` with `process.loadEnvFile` when present, runs the 12 questions from the design through `answerQuestion` with the real data, compares intent and fields with the expected values, prints pass/fail per question and the total, and checks that every returned club id exists in `data/clubs.json`
  - With `anthropic`, it prints how many calls it will make and asks for confirmation before running
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 9. Final Checkpoint - Ensure all tests pass
  - Run `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` and `npm run eval:ask -- --provider rules`
  - Verify all requirements are covered and review the implementation against the design
