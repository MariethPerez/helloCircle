"use client";
// The Ask page in the browser: the example questions, the list of questions
// and answers ("turns"), and the question box.
//
// The turns live only in React state (Req 1.6): nothing is saved, and a
// reload starts again. Each question is answered on its own.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnswerView } from "@/components/ask/AnswerView";
import { ImmigrationMessage } from "@/components/ask/ImmigrationMessage";
import { QuestionBox } from "@/components/ask/QuestionBox";
import type { Answer } from "@/server/ask"; // a type only: no server code reaches the browser

export const EXAMPLE_QUESTIONS = [
  "What's on Wednesday evening near Bloor?",
  "Which clubs are online on Saturday?",
  "Can a refugee claimant join a club on Monday?",
];

type Turn =
  | { id: number; question: string; status: "loading" }
  | { id: number; question: string; status: "done"; answer: Answer }
  | { id: number; question: string; status: "error"; message: string };

const GENERIC_ERROR = "Something went wrong. Please try again, or use Find.";

export function AskView() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(0);
  const lastTurn = useRef<HTMLLIElement>(null);
  const busy = turns.some((t) => t.status === "loading");

  // Bring the newest question into view when it is added or answered.
  useEffect(() => {
    lastTurn.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [turns]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    const id = nextId.current++;
    setTurns((all) => [...all, { id, question: text, status: "loading" }]);
    setDraft("");

    let finished: Turn;
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const body = await response.json();
      finished = response.ok
        ? { id, question: text, status: "done", answer: body as Answer }
        : { id, question: text, status: "error", message: typeof body.error === "string" ? body.error : GENERIC_ERROR };
    } catch {
      finished = { id, question: text, status: "error", message: GENERIC_ERROR }; // offline, or the server did not answer
    }
    setTurns((all) => all.map((t) => (t.id === id ? finished : t)));
    // After an error, put the question back so the user can send it again.
    if (finished.status === "error") setDraft((current) => current || text);
  }

  return (
    <div className="mt-5 flex flex-col gap-5">
      {turns.length === 0 && <ExampleQuestions onPick={ask} disabled={busy} />}

      {turns.length > 0 && (
        <ol className="flex flex-col gap-6" aria-label="Questions and answers">
          {turns.map((turn, i) => (
            <li key={turn.id} ref={i === turns.length - 1 ? lastTurn : undefined} className="scroll-mt-4">
              <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-coral-tint px-4 py-2.5 text-base">
                <span className="sr-only">You asked: </span>
                {turn.question}
              </p>
              <div className="mt-3">
                {turn.status === "loading" && (
                  <p role="status" className="text-base text-ink-soft">
                    Looking for clubs…
                  </p>
                )}
                {turn.status === "error" && (
                  <p role="alert" className="text-base">
                    {turn.message}{" "}
                    <Link href="/" className="font-bold text-coral-text underline underline-offset-2">
                      Go to Find
                    </Link>
                  </p>
                )}
                {turn.status === "done" && <TurnAnswer answer={turn.answer} turnId={turn.id} onPick={ask} busy={busy} />}
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* On a phone the box stays at the bottom of the screen, within thumb reach. */}
      <div className="sticky bottom-0 -mx-4 border-t border-chip bg-cream px-4 pt-3 pb-4 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <QuestionBox value={draft} onChange={setDraft} onSend={() => ask(draft)} busy={busy} />
      </div>
    </div>
  );
}

function ExampleQuestions({ onPick, disabled }: { onPick: (question: string) => void; disabled: boolean }) {
  return (
    <section aria-labelledby="examples-heading">
      <h2 id="examples-heading" className="text-sm font-bold text-ink-soft">
        Try one of these
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {EXAMPLE_QUESTIONS.map((question) => (
          <li key={question}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(question)}
              className="min-h-11 w-full rounded-3xl border-2 border-chip bg-card px-4 py-2 text-left text-base hover:border-coral disabled:opacity-50"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Picks the view for each kind of answer (like a `match answer.kind:` in Python).
function TurnAnswer({
  answer,
  turnId,
  onPick,
  busy,
}: {
  answer: Answer;
  turnId: number;
  onPick: (q: string) => void;
  busy: boolean;
}) {
  if (answer.kind === "unclear") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-base">Sorry, I did not understand. I can find English clubs by day, time, place and who can join.</p>
        <ExampleQuestions onPick={onPick} disabled={busy} />
      </div>
    );
  }
  if (answer.kind === "immigration") return <ImmigrationMessage />;
  return <AnswerView answer={answer} idPrefix={`t${turnId}-`} />;
}
