"use client";
// The question box: a labelled text area, the send button and the privacy line.
// Enter sends; Shift+Enter starts a new line.
import { SendHorizontal } from "lucide-react";

export const MAX_QUESTION_LENGTH = 300;

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  busy: boolean;
}

export function QuestionBox({ value, onChange, onSend, busy }: Props) {
  const canSend = !busy && value.trim().length > 0;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault(); // stay on the page; AskView sends the question with fetch
        if (canSend) onSend();
      }}
    >
      <label htmlFor="question" className="mb-1 block text-sm font-bold text-ink-soft">
        Your question
      </label>
      <div className="flex items-end gap-2">
        <textarea
          id="question"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (canSend) onSend();
            }
          }}
          maxLength={MAX_QUESTION_LENGTH}
          rows={2}
          placeholder="What's on Wednesday evening near Bloor?"
          aria-describedby="question-privacy"
          className="min-h-12 flex-1 resize-none rounded-3xl border-2 border-chip bg-card px-4 py-2.5 text-base lg:text-lg"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-coral-strong px-5 text-base font-bold text-white hover:brightness-95 disabled:opacity-50"
        >
          <SendHorizontal className="size-5" aria-hidden="true" />
          Ask
        </button>
      </div>
      <p id="question-privacy" className="mt-1.5 text-sm text-ink-soft">
        Your question is sent to an AI service to find clubs. It is not saved.
      </p>
    </form>
  );
}
