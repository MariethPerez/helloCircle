// The Anthropic provider: Claude reads the question and fills in the search
// fields. It uses structured output, so the answer arrives already checked
// against SearchFieldsSchema (the model cannot return a field we did not ask for).
//
// "server-only" makes `next build` fail if a browser component ever imports
// this file, so the API key and this code never reach the browser.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { SearchFieldsSchema, type AiProvider, type ProviderContext, type SearchFields } from "@/server/ai/types";

/** One constant: switch to "claude-opus-5-5" if the eval shows too many misses. */
export const MODEL = "claude-haiku-5-5";

/** The instructions for the model. The question goes in the user message, alone. */
export function systemPrompt(context: ProviderContext): string {
  return `You turn a newcomer's question about English conversation clubs in Toronto into search fields.
You only fill in the fields. You never answer the question yourself.

Fields:
- intent:
  - "search" when the person is looking for a club, a class or a place to practise English, or asks who can join a club.
    "Can a refugee claimant join?" is a search with status "refugee_claimant".
  - "immigration" when the person asks for advice about their own immigration case: visas, permanent residence or
    citizenship applications, refugee claims or hearings, work or study permits, sponsorship, deportation, legal rights.
    "Will joining a club help my refugee claim?" and "Can I get PR if I join a club?" are immigration.
  - "unclear" when the question is not about finding an English club (weather, jokes, greetings, other topics).
  For "immigration" and "unclear", leave every other field empty (null or false).
- day: the day of the week asked for ("mon" … "sun"). "weekend" is "sat". For "today", "tonight" or "tomorrow",
  use the day counted from today, which is "${context.today}". Otherwise null.
- timeOfDay: "morning" (before noon), "afternoon" (noon to 5 PM) or "evening" (after 5 PM, "tonight", "night"), or null.
- station: a subway station from the list below, written exactly as in the list, when the question names it or a street
  it is on ("near Bloor" → "Bloor-Yonge"). Otherwise null. Never write a name that is not in the list.
- online: true when the person wants online, virtual or Zoom clubs.
- status: "refugee_claimant" (refugee claimant, asylum seeker), "pr_or_protected" (permanent resident, protected
  person, convention refugee) or "other_status" (work permit, study permit, visitor, international student), only when
  the person says their status. Otherwise null.
- programType: "esl_class" for ESL or LINC classes, "conversation" for conversation circles or clubs when the person
  asks for that kind specifically. Otherwise null.
- womenOnly: true when the person asks for clubs for women.
- includeOutsideToronto: true when the person asks about a town outside Toronto (Mississauga, Brampton, Markham…).

Subway stations: ${context.stationNames.join(", ")}.`;
}

export function createAnthropicProvider(apiKey: string): AiProvider {
  const client = new Anthropic({ apiKey });

  return {
    name: "anthropic",
    async toSearchFields(question: string, context: ProviderContext): Promise<SearchFields> {
      const message = await client.messages.parse(
        {
          model: MODEL,
          max_tokens: 2000,
          system: systemPrompt(context),
          messages: [{ role: "user", content: question }],
          output_config: { effort: "low", format: zodOutputFormat(SearchFieldsSchema) },
        },
        // No retries: if Claude is slow or down, plan B answers right away.
        { timeout: 10_000, maxRetries: 0 },
      );

      if (message.stop_reason === "refusal" || message.stop_reason === "max_tokens" || !message.parsed_output) {
        const error = new Error(`no usable answer (stop reason: ${message.stop_reason})`);
        error.name = "ProviderNoAnswer";
        throw error;
      }
      return message.parsed_output;
    },
  };
}
