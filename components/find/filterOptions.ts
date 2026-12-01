// The choices for each filter, shared by the phone sheets and the wide-screen
// selects, so both always offer exactly the same options and words.
import type { Day, StatusChoice, TimeOfDay } from "@/lib/filters";

export type Option<T> = { value: T | ""; label: string; short?: string };

export const DAY_OPTIONS: Option<Day>[] = [
  { value: "", label: "Any day" },
  { value: "mon", label: "Monday" },
  { value: "tue", label: "Tuesday" },
  { value: "wed", label: "Wednesday" },
  { value: "thu", label: "Thursday" },
  { value: "fri", label: "Friday" },
  { value: "sat", label: "Saturday" },
  { value: "sun", label: "Sunday" },
];

export const TIME_OPTIONS: Option<TimeOfDay>[] = [
  { value: "", label: "Any time" },
  { value: "morning", label: "Morning (before 12 PM)", short: "Morning" },
  { value: "afternoon", label: "Afternoon (12 PM – 5 PM)", short: "Afternoon" },
  { value: "evening", label: "Evening (after 5 PM)", short: "Evening" },
];

export const WHO_OPTIONS: Option<StatusChoice>[] = [
  { value: "", label: "Everyone (show all clubs)", short: "Everyone" },
  { value: "pr_or_protected", label: "I'm a permanent resident or protected person", short: "PR / protected" },
  { value: "refugee_claimant", label: "I'm a refugee claimant", short: "Refugee claimant" },
  { value: "other_status", label: "I have another status (visitor, student, worker…)", short: "Other status" },
];

export const PROGRAM_OPTIONS: Option<"conversation" | "esl_class">[] = [
  { value: "", label: "Any kind of program" },
  { value: "conversation", label: "Conversation circles" },
  { value: "esl_class", label: "ESL classes" },
];

/** The text for a pill or select: the short label of the chosen option. */
export function optionText<T>(options: Option<T>[], value: T | undefined): string {
  const option = options.find((o) => o.value === (value ?? ""));
  return option?.short ?? option?.label ?? "";
}
