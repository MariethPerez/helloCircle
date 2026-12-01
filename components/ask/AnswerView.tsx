"use client";
// The answer to one question: the sentence, the club cards and "Why these clubs?".
//
// The cards are the same ClubCard as on Find, built from data/clubs.json —
// never from the AI's text. Five are shown first; "Show all N" shows the rest.
import { useState } from "react";
import { ClubCard } from "@/components/ClubCard";
import type { Answer, RelaxedFilter } from "@/server/ask"; // types only

const FIRST_CARDS = 5;

const RELAXED_LABEL: Record<RelaxedFilter, string> = {
  timeOfDay: "the time of day",
  day: "the day",
  near: "the place",
};

type ResultsAnswer = Extract<Answer, { kind: "results" }>; // the "results" case of the union

interface Props {
  answer: ResultsAnswer;
  /** Unique per turn, so the same club in two answers does not repeat an HTML id. */
  idPrefix: string;
}

export function AnswerView({ answer, idPrefix }: Props) {
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const { matches, relaxed } = answer;
  const shown = showAll ? matches : matches.slice(0, FIRST_CARDS);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-base font-bold lg:text-lg">{answer.sentence}</p>

      {matches.length > 0 && (
        <>
          {relaxed.length > 0 && (
            <h3 className="text-sm font-bold text-ink-soft">
              Close options · without {relaxed.map((r) => RELAXED_LABEL[r]).join(" and ")}
            </h3>
          )}
          <p className="text-sm text-ink-soft">Confirm with the organization before you go.</p>

          <ol className="flex flex-col gap-3" aria-label="Clubs">
            {shown.map((match) => (
              <li key={match.club.id}>
                <ClubCard
                  match={match}
                  placeLabel={match.placeLabel}
                  selected={match.club.id === selectedId}
                  onSelect={setSelectedId}
                  idPrefix={idPrefix}
                />
              </li>
            ))}
          </ol>

          {!showAll && matches.length > FIRST_CARDS && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="min-h-11 self-start rounded-full border-2 border-coral-strong px-5 font-bold text-coral-text hover:bg-coral-tint"
            >
              Show all {matches.length}
            </button>
          )}
        </>
      )}

      {answer.chips.length > 0 && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-bold text-ink-soft">Why these clubs?</summary>
          <p className="mt-1">We searched for:</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {answer.chips.map((chip) => (
              <li key={chip} className="rounded-full bg-chip px-3 py-0.5">
                {chip}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
