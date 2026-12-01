// "More details", closed by default (progressive disclosure, docs/prd.md
// section 8): the directory's own wording, notes, partner, and where in the
// PDF the club was found, so anyone can check it (Req 5.8).
import { ChevronDown } from "lucide-react";
import type { Club, Section } from "@/lib/club-schema";
import { formatDate } from "@/lib/format";

const TABLE: Record<Section, string> = {
  agency: "settlement agency table",
  library: "library table",
  faith: "faith-based table",
};

export function MoreDetails({ club }: { club: Club }) {
  const rows: [string, string][] = [["Schedule as written in the directory", club.scheduleOriginal]];
  if (club.notes) rows.push(["Notes", club.notes]);
  if (club.libraryPartner) rows.push(["Run with", `${club.libraryPartner} (Library Settlement Partnership)`]);
  if (club.alsoListedIn.length) rows.push(["Also listed in", club.alsoListedIn.map((s) => `the ${TABLE[s]}`).join(" and ")]);
  rows.push(["Found in", `The ${TABLE[club.section]}, page ${club.sourcePage} of the directory`]);
  if (club.linkSource === "netlip") rows.push(["Link", "From the NETLIP directory"]);
  if (club.linkSource === "official_site" && club.linkCheckedOn) {
    rows.push(["Link", `Added from the organization’s official website, checked ${formatDate(club.linkCheckedOn)}`]);
  }

  return (
    <details className="group mt-4">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border-2 border-chip px-5 font-bold">
        More details
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <dl className="mt-3 flex flex-col gap-3">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt className="text-sm font-bold text-ink-soft">{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
