// The fixed answer for immigration or legal questions (Req 4.2).
// The app never asks the AI to answer these; it always shows this text.
import { Scale } from "lucide-react";

export const IMMIGRATION_TEXT =
  "Hello Circle In can't answer immigration or legal questions. For advice about your status or application, talk to a licensed immigration consultant or a lawyer, or ask a settlement agency near you. Their help is often free.";

export function ImmigrationMessage() {
  return (
    <div className="flex gap-3 rounded-3xl bg-card p-4 shadow-sm lg:p-6">
      <Scale className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden="true" />
      <p className="text-base lg:text-lg">{IMMIGRATION_TEXT}</p>
    </div>
  );
}
