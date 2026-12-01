// The contract between the app and any AI provider (Anthropic now, the rules
// plan B, maybe Gemini or Groq later). The rest of the app only talks to this
// contract, so changing providers means adding one file.
//
// Python comparison: `AiProvider` is like a `typing.Protocol`, and
// `SearchFieldsSchema` is like a Pydantic model that validates the provider's answer.
import { z } from "zod";
import { DAYS } from "@/lib/club-schema";
import type { Day } from "@/lib/filters";

// The only things a provider may return. Every field is required but may be
// null (instead of optional): that keeps the JSON schema simple for
// structured output, and the model has to decide on every field.
export const SearchFieldsSchema = z.strictObject({
  /** "search" for club questions, "immigration" for status/legal advice, "unclear" for anything else. */
  intent: z.enum(["search", "immigration", "unclear"]),
  day: z.enum(DAYS).nullable(),
  timeOfDay: z.enum(["morning", "afternoon", "evening"]).nullable(),
  /** A name from data/ttc-stations.json; anything else is dropped by the app. */
  station: z.string().nullable(),
  online: z.boolean(),
  status: z.enum(["pr_or_protected", "refugee_claimant", "other_status"]).nullable(),
  programType: z.enum(["conversation", "esl_class"]).nullable(),
  womenOnly: z.boolean(),
  includeOutsideToronto: z.boolean(),
});

// z.infer turns the schema into a TypeScript type, so the two never disagree.
export type SearchFields = z.infer<typeof SearchFieldsSchema>;

/** What a provider gets besides the question. */
export interface ProviderContext {
  /** The station names it may choose from. */
  stationNames: string[];
  /** Today in Toronto, for "today", "tonight" and "tomorrow". */
  today: Day;
}

export interface AiProvider {
  name: "anthropic" | "rules";
  /** Turn a question into search fields. May throw; the caller then falls back to the rules provider. */
  toSearchFields(question: string, context: ProviderContext): Promise<SearchFields>;
}

/** Search fields with nothing set: the starting point for a provider. */
export const EMPTY_FIELDS: SearchFields = {
  intent: "search",
  day: null,
  timeOfDay: null,
  station: null,
  online: false,
  status: null,
  programType: null,
  womenOnly: false,
  includeOutsideToronto: false,
};
