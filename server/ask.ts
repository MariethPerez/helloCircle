// The Ask logic: question → provider → checked filters → real clubs.
//
// The AI provider only fills in search fields. Everything the user sees
// (the clubs, the sentence, the "Why these clubs?" chips) is built here from
// data/clubs.json and app text, never from model text (Req 2).
//
// No React and no Next.js here, so it can be tested with fake providers and
// fictional clubs, and reused by the eval script.
import type { Club } from "@/lib/club-schema";
import type { Station } from "@/lib/clubs";
import { filterClubs, type ClubMatch, type Day, type Filters } from "@/lib/filters";
import { DAY_FULL, placeLabel } from "@/lib/format";
import { SearchFieldsSchema, type AiProvider, type SearchFields } from "@/server/ai/types";

/** How long the AI provider may take before plan B answers (Req 5.4). */
export const PROVIDER_TIMEOUT_MS = 10_000;

/** Filters that may be dropped, in this order, when nothing matches (Req 3.1). */
export type RelaxedFilter = "timeOfDay" | "day" | "near";
const RELAX_ORDER: RelaxedFilter[] = ["timeOfDay", "day", "near"];

export type AnswerMatch = ClubMatch & { placeLabel: string };
type ProviderName = AiProvider["name"];

export type Answer =
  | {
      kind: "results";
      provider: ProviderName;
      sentence: string;
      chips: string[];
      /** The filters dropped to find close options; empty for exact matches. */
      relaxed: RelaxedFilter[];
      /** All matches, sorted; the page shows five and a "Show all" button. */
      matches: AnswerMatch[];
    }
  | { kind: "immigration"; provider: ProviderName }
  | { kind: "unclear"; provider: ProviderName };

export interface AskDeps {
  provider: AiProvider;
  fallback: AiProvider;
  clubs: Club[];
  stations: Station[];
  today: Day;
  timeoutMs?: number;
}

/**
 * Turn the provider's fields into Find-page filters. Values outside the fixed
 * lists are dropped (Req 2.4): an unknown station, or a station together with
 * "online" (online wins).
 */
export function toFilters(fields: SearchFields, stations: Station[]): Filters {
  const filters: Filters = {
    womenOnly: fields.womenOnly,
    includeOutsideToronto: fields.includeOutsideToronto,
    ...(fields.day ? { day: fields.day } : {}),
    ...(fields.timeOfDay ? { timeOfDay: fields.timeOfDay } : {}),
    ...(fields.status ? { status: fields.status } : {}),
    ...(fields.programType ? { programType: fields.programType } : {}),
  };
  if (fields.online) {
    filters.near = { kind: "online" };
  } else if (fields.station) {
    const wanted = fields.station.trim().toLowerCase();
    const station = stations.find((s) => s.name.toLowerCase() === wanted);
    if (station) filters.near = { kind: "station", label: station.name, lat: station.lat, lng: station.lng };
  }
  return filters;
}

function withoutFilter(filters: Filters, key: RelaxedFilter): Filters {
  const copy = { ...filters };
  delete copy[key];
  return copy;
}

/**
 * Run the filters; when nothing matches, drop time of day, then day, then the
 * place, one at a time, until something matches. Status, program type and
 * women only are never dropped: they decide whether the user can go at all.
 */
export function findWithRelaxing(
  clubs: Club[],
  filters: Filters,
  today: Day,
): { matches: ClubMatch[]; relaxed: RelaxedFilter[] } {
  let current = filters;
  const relaxed: RelaxedFilter[] = [];
  let matches = filterClubs(clubs, current, today);
  for (const key of RELAX_ORDER) {
    if (matches.length > 0) break;
    if (current[key] === undefined) continue;
    current = withoutFilter(current, key);
    relaxed.push(key);
    matches = filterClubs(clubs, current, today);
  }
  return { matches, relaxed };
}

const TIME_TEXT = { morning: "Morning", afternoon: "Afternoon", evening: "Evening" } as const;
const STATUS_TEXT = {
  pr_or_protected: "Permanent resident or protected person",
  refugee_claimant: "Refugee claimant",
  other_status: "Other status",
} as const;
const PROGRAM_TEXT = { conversation: "Conversation circles", esl_class: "ESL classes" } as const;
const RELAXED_TEXT: Record<RelaxedFilter, string> = { timeOfDay: "the time of day", day: "the day", near: "the place" };

/** The "Why these clubs?" chips, in plain words (Req 1.5). */
export function describeFilters(filters: Filters): string[] {
  const chips: string[] = [];
  if (filters.day) chips.push(DAY_FULL[filters.day]);
  if (filters.timeOfDay) chips.push(TIME_TEXT[filters.timeOfDay]);
  if (filters.near?.kind === "online") chips.push("Online");
  else if (filters.near) chips.push(`Near ${filters.near.label}`);
  if (filters.status) chips.push(STATUS_TEXT[filters.status]);
  if (filters.programType) chips.push(PROGRAM_TEXT[filters.programType]);
  if (filters.womenOnly) chips.push("Women only");
  if (filters.includeOutsideToronto) chips.push("Including outside Toronto");
  return chips;
}

/** Join a list in plain English: "a", "a and b", "a, b and c". */
function joinWords(words: string[]): string {
  return words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** The answer sentence, written by the app (Req 2.5, 3.1, 3.2). */
export function answerSentence(count: number, chips: string[], relaxed: RelaxedFilter[]): string {
  const clubs = `${count} ${count === 1 ? "club" : "clubs"}`;
  const asked = chips.join(" · ");
  if (relaxed.length === 0) {
    if (count === 0) return asked ? `No clubs found for ${asked}.` : "No clubs found.";
    return asked ? `${clubs} found for ${asked}.` : `${clubs} found.`;
  }
  const dropped = joinWords(relaxed.map((r) => RELAXED_TEXT[r]));
  if (count === 0) return `No clubs found for ${asked}, even without ${dropped}.`;
  return `No clubs found for ${asked}. Here ${count === 1 ? "is 1 close option" : `are ${count} close options`} without ${dropped}.`;
}

/** Resolve with the promise, or reject after `ms`. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("ProviderTimeout")), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

/**
 * Ask the provider; on any error, timeout or invalid answer, ask the fallback
 * (the rules provider) instead (Req 5.4). Logs only the error's name, never
 * the question (Req 6.1).
 */
async function readQuestion(
  question: string,
  deps: AskDeps,
): Promise<{ fields: SearchFields; provider: ProviderName }> {
  const context = { stationNames: deps.stations.map((s) => s.name), today: deps.today };
  if (deps.provider !== deps.fallback) {
    try {
      const raw = await withTimeout(deps.provider.toSearchFields(question, context), deps.timeoutMs ?? PROVIDER_TIMEOUT_MS);
      return { fields: SearchFieldsSchema.parse(raw), provider: deps.provider.name };
    } catch (error) {
      console.warn(`AI provider "${deps.provider.name}" failed (${error instanceof Error ? error.name : "unknown"}); using ${deps.fallback.name}`);
    }
  }
  return { fields: await deps.fallback.toSearchFields(question, context), provider: deps.fallback.name };
}

export async function answerQuestion(question: string, deps: AskDeps): Promise<Answer> {
  const { fields, provider } = await readQuestion(question, deps);
  if (fields.intent === "immigration") return { kind: "immigration", provider };
  if (fields.intent === "unclear") return { kind: "unclear", provider };

  const filters = toFilters(fields, deps.stations);
  const chips = describeFilters(filters);
  const { matches, relaxed } = findWithRelaxing(deps.clubs, filters, deps.today);
  return {
    kind: "results",
    provider,
    sentence: answerSentence(matches.length, chips, relaxed),
    chips,
    relaxed,
    matches: matches.map((m) => ({ ...m, placeLabel: placeLabel(m.club, deps.stations) })),
  };
}
