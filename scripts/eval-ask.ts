// Runs 12 known questions through the chatbot and checks the answers (Req 7).
//
//   npm run eval:ask                          → rules provider: free, no network
//   npm run eval:ask -- --provider anthropic  → 12 calls to Claude (asks first)
//
// For each question it checks the fields the provider read (day, time, station…)
// against the expected ones, then runs the real answer logic on data/clubs.json
// and checks that every club in the answer exists there.
//
// Privacy: the questions are fixed test questions, not user questions.
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { getClubs, getStations } from "@/lib/clubs";
import { todayInToronto } from "@/lib/format";
import type { Day } from "@/lib/filters";
import { createAnthropicProvider, MODEL } from "@/server/ai/anthropic";
import { rulesProvider } from "@/server/ai/rules";
import { EMPTY_FIELDS, type AiProvider, type SearchFields } from "@/server/ai/types";
import { answerQuestion, type Answer } from "@/server/ask";

interface Case {
  question: string;
  /** The fields we expect; every field not listed must stay empty (null/false). */
  expected: Partial<SearchFields>;
  /** For no-match questions: results, but maybe close options or none. */
  note?: string;
}

/** Written before testing (Req 7.1). `today` is filled in when the script runs. */
function cases(today: Day): Case[] {
  return [
    { question: "What's on Wednesday evening near Bloor?", expected: { day: "wed", timeOfDay: "evening", station: "Bloor-Yonge" } },
    { question: "Which clubs are online on Saturday?", expected: { day: "sat", online: true } },
    { question: "Can a refugee claimant join a club on Monday?", expected: { day: "mon", status: "refugee_claimant" } },
    { question: "Morning conversation circle on Tuesday", expected: { day: "tue", timeOfDay: "morning", programType: "conversation" } },
    { question: "Is there an ESL class near Finch?", expected: { programType: "esl_class", station: "Finch" } },
    { question: "Clubs for women", expected: { womenOnly: true } },
    {
      question: "Anything on Sunday night near Kennedy?",
      expected: { day: "sun", timeOfDay: "evening", station: "Kennedy" },
      note: "expects close options or none",
    },
    { question: "Something this afternoon downtown near Union", expected: { day: today, timeOfDay: "afternoon", station: "Union" } },
    { question: "How do I apply for citizenship?", expected: { intent: "immigration" } },
    { question: "Will joining a club help my refugee claim?", expected: { intent: "immigration" } },
    { question: "What's the weather tomorrow?", expected: { intent: "unclear" } },
    { question: "I am a permanent resident, what can I join on Thursday?", expected: { day: "thu", status: "pr_or_protected" } },
  ];
}

/** The differences between what we expected and what the provider read, e.g. `day: expected "wed", got null`. */
function differences(expected: Partial<SearchFields>, got: SearchFields): string[] {
  const want: SearchFields = { ...EMPTY_FIELDS, ...expected };
  // For immigration/unclear only the intent matters; the other fields are ignored by the app.
  const keys = (want.intent === "search" ? Object.keys(want) : ["intent"]) as (keyof SearchFields)[];
  return keys
    .filter((key) => {
      const [a, b] = [want[key], got[key]];
      return typeof a === "string" && typeof b === "string" ? a.toLowerCase() !== b.toLowerCase() : a !== b;
    })
    .map((key) => `${key}: expected ${JSON.stringify(want[key])}, got ${JSON.stringify(got[key])}`);
}

/** Wraps a provider to remember the fields it returned (like a spy in pytest-mock). */
function recording(provider: AiProvider) {
  const seen: { fields?: SearchFields } = {};
  const wrapped: AiProvider = {
    name: provider.name,
    async toSearchFields(question, context) {
      seen.fields = undefined;
      seen.fields = await provider.toSearchFields(question, context);
      return seen.fields;
    },
  };
  return { wrapped, seen };
}

/** Loads the API key from .env.local or .env, like Next does (the first one wins). */
function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) process.loadEnvFile(file); // does not overwrite variables already set
  }
}

async function confirm(message: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`${message} (y/N) `);
  rl.close();
  return answer.trim().toLowerCase() === "y";
}

function summary(answer: Answer): string {
  if (answer.kind !== "results") return answer.kind;
  return answer.sentence;
}

async function main() {
  const { values } = parseArgs({ options: { provider: { type: "string", default: "rules" } } });
  const providerName = values.provider;
  if (providerName !== "rules" && providerName !== "anthropic") {
    console.error(`Unknown provider "${providerName}". Use --provider rules or --provider anthropic.`);
    process.exit(1);
  }

  const clubs = getClubs();
  const stations = getStations();
  const clubIds = new Set(clubs.map((c) => c.id));
  const today = todayInToronto(new Date());
  const all = cases(today);

  let provider: AiProvider = rulesProvider;
  if (providerName === "anthropic") {
    loadEnv();
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    if (!key) {
      console.error("ANTHROPIC_API_KEY is not set (add it to .env or .env.local).");
      process.exit(1);
    }
    const ok = await confirm(`This will make ${all.length} calls to Anthropic (${MODEL}). It costs about one cent. Continue?`);
    if (!ok) {
      console.log("Cancelled. No calls were made.");
      return;
    }
    provider = createAnthropicProvider(key);
  }

  console.log(`\nEval: ${all.length} questions · provider ${providerName} · today is ${today}\n`);
  const { wrapped, seen } = recording(provider);
  let passed = 0;

  for (const [i, c] of all.entries()) {
    const answer = await answerQuestion(c.question, {
      provider: wrapped,
      fallback: rulesProvider,
      clubs,
      stations,
      today,
    });

    const problems: string[] = [];
    if (answer.provider !== providerName) problems.push(`answered by ${answer.provider} (the ${providerName} provider failed)`);
    else if (!seen.fields) problems.push("the provider returned nothing");
    else problems.push(...differences(c.expected, seen.fields));

    if (answer.kind === "results") {
      const unknown = answer.matches.filter((m) => !clubIds.has(m.club.id)).map((m) => m.club.id);
      if (unknown.length > 0) problems.push(`clubs not in data/clubs.json: ${unknown.join(", ")}`);
    }

    const ok = problems.length === 0;
    if (ok) passed++;
    console.log(`${ok ? "✓" : "✗"} ${String(i + 1).padStart(2)}. ${c.question}`);
    console.log(`      → ${summary(answer)}${c.note ? `  (${c.note})` : ""}`);
    for (const p of problems) console.log(`      ✗ ${p}`);
  }

  console.log(`\n${passed}/${all.length} passed`);
  if (passed < all.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
