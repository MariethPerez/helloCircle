// Plan B: reads the question with simple word rules, without AI and without
// the network. It answers when there is no API key, when the AI provider fails,
// or when AI_PROVIDER=rules. It understands less than the AI, but it never
// invents anything: every value it returns comes from a fixed list.
import { DAYS } from "@/lib/club-schema";
import type { Day } from "@/lib/filters";
import { EMPTY_FIELDS, type AiProvider, type ProviderContext, type SearchFields } from "@/server/ai/types";

/** Lower case, and every character that is not a letter or digit becomes a space. */
function normalize(text: string): string {
  return ` ${text.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
}

/** True when one of the phrases appears as whole words in the normalized text. */
function has(text: string, phrases: string[]): boolean {
  return phrases.some((p) => text.includes(` ${p} `));
}

const DAY_WORDS: Record<Day, string[]> = {
  mon: ["monday", "mondays", "mon"],
  tue: ["tuesday", "tuesdays", "tue", "tues"],
  wed: ["wednesday", "wednesdays", "wed"],
  thu: ["thursday", "thursdays", "thu", "thur", "thurs"],
  fri: ["friday", "fridays", "fri"],
  sat: ["saturday", "saturdays", "sat", "weekend"],
  sun: ["sunday", "sundays", "sun"],
};

function readDay(text: string, today: Day): Day | null {
  for (const day of DAYS) if (has(text, DAY_WORDS[day])) return day;
  if (has(text, ["today", "tonight", "this morning", "this afternoon", "this evening"])) return today;
  if (has(text, ["tomorrow"])) return DAYS[(DAYS.indexOf(today) + 1) % 7];
  return null;
}

function readTimeOfDay(text: string): SearchFields["timeOfDay"] {
  if (has(text, ["morning", "mornings"])) return "morning";
  if (has(text, ["afternoon", "afternoons"])) return "afternoon";
  if (has(text, ["evening", "evenings", "tonight", "night", "nights", "after work"])) return "evening";
  return null;
}

/**
 * The station named in the question. The longest name wins, so "Finch West"
 * beats "Finch". The part before a hyphen also counts: "Bloor" → "Bloor-Yonge".
 */
function readStation(text: string, stationNames: string[]): string | null {
  let best: { name: string; length: number } | null = null;
  for (const name of stationNames) {
    const full = normalize(name).trim();
    const short = name.includes("-") ? normalize(name.split("-")[0]).trim() : null;
    for (const phrase of short ? [full, short] : [full]) {
      if (has(text, [phrase]) && (!best || phrase.length > best.length)) best = { name, length: phrase.length };
    }
  }
  return best?.name ?? null;
}

function readStatus(text: string): SearchFields["status"] {
  // "refugee claimant" first, so it is not read as "convention refugee".
  if (has(text, ["refugee claimant", "refugee claimants", "claimant", "asylum seeker", "asylum"])) return "refugee_claimant";
  if (has(text, ["permanent resident", "permanent residents", "pr", "protected person", "convention refugee", "landed immigrant"])) {
    return "pr_or_protected";
  }
  if (has(text, ["work permit", "study permit", "international student", "visitor", "student visa"])) return "other_status";
  return null;
}

function readProgramType(text: string): SearchFields["programType"] {
  if (has(text, ["esl", "class", "classes", "linc"])) return "esl_class";
  if (has(text, ["conversation circle", "conversation circles", "conversation club", "conversation clubs"])) return "conversation";
  return null;
}

// Immigration questions. Strong phrases are about the user's own case and
// always get the fixed message. Weak words only do when the question is not
// about joining a club ("I have a work permit, can I join?" is a search).
const STRONG_IMMIGRATION = [
  "claim", "my claim", "citizenship", "deport", "deported", "deportation", "lawyer", "sponsor", "sponsorship",
  "apply", "application", "hearing", "get pr", "pr card", "become a permanent resident",
];
const WEAK_IMMIGRATION = ["visa", "permit", "status", "immigration", "ircc", "immigrate"];
const CLUB_WORDS = [
  "club", "clubs", "join", "joining", "conversation", "circle", "class", "classes", "practice", "practise",
  "english", "esl", "group", "meet", "meeting",
];
// Words that make a day or time look like a search ("What's on Monday?").
const SEARCH_WORDS = ["what s on", "whats on", "anything", "something", "where", "near", "find", "go", "open"];

export const rulesProvider: AiProvider = {
  name: "rules",
  async toSearchFields(question: string, context: ProviderContext): Promise<SearchFields> {
    const text = normalize(question);

    if (has(text, STRONG_IMMIGRATION) || (has(text, WEAK_IMMIGRATION) && !has(text, CLUB_WORDS))) {
      return { ...EMPTY_FIELDS, intent: "immigration" };
    }

    const fields: SearchFields = {
      ...EMPTY_FIELDS,
      day: readDay(text, context.today),
      timeOfDay: readTimeOfDay(text),
      station: readStation(text, context.stationNames),
      online: has(text, ["online", "virtual", "zoom", "from home"]),
      status: readStatus(text),
      programType: readProgramType(text),
      womenOnly: has(text, ["women", "woman", "ladies", "female"]),
      includeOutsideToronto: has(text, [
        "outside toronto", "mississauga", "brampton", "markham", "vaughan", "richmond hill", "ajax", "pickering", "oakville",
      ]),
    };

    // A day or a time alone is not enough ("What's the weather tomorrow?"):
    // the question must also look like a search for a club.
    const strongField =
      fields.station || fields.online || fields.status || fields.programType || fields.womenOnly || fields.includeOutsideToronto;
    if (!strongField && !has(text, [...CLUB_WORDS, ...SEARCH_WORDS])) return { ...EMPTY_FIELDS, intent: "unclear" };
    return fields;
  },
};
