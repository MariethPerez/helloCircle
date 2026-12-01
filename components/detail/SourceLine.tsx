// The small source line at the bottom of the card (Req 5.5, 5.6).
import { Info } from "lucide-react";
import type { Club } from "@/lib/club-schema";
import { formatDate } from "@/lib/format";
import { SOURCE_SHORT, SOURCE_URL } from "@/lib/source";

export function SourceLine({ club }: { club: Club }) {
  return (
    <footer className="mt-6 flex gap-2 border-t border-chip pt-4 text-sm text-ink-soft">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        Source:{" "}
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-ink underline underline-offset-2">
          {SOURCE_SHORT}
        </a>
        . Last checked {formatDate(club.lastVerified)}. Schedules may have changed. Confirm with the organization. These
        programs do not give certificates for citizenship applications.
      </p>
    </footer>
  );
}
