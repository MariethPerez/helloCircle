// "Who can join" box (prototype: beige box with the original wording in quotes).
// A "What does this mean?" link appears only for terms that need explaining
// (author's decision): no link for plain wording such as "Open to all".
import type { Club } from "@/lib/club-schema";
import { DISCLAIMER, termsIn } from "@/lib/glossary";

export function WhoCanJoin({ club }: { club: Club }) {
  const terms = termsIn(club.eligibilityOriginal);

  return (
    <section aria-labelledby="who-heading" className="mt-6 rounded-3xl bg-chip p-5">
      <h2 id="who-heading" className="text-lg font-extrabold">
        Who can join
      </h2>
      <p className="mt-1 text-lg">
        {club.eligibilityOriginal ? `“${club.eligibilityOriginal}”` : "The directory does not say. Ask the organization."}
      </p>
      {club.eligibilityCategory === "members_only" && (
        <p className="mt-1 text-ink-soft">You need to be a member or client of the organization first.</p>
      )}

      {terms.length > 0 && (
        <div className="mt-3 flex flex-col gap-1">
          {terms.map((term) => (
            // <details> is built into the browser: keyboard accessible, and it
            // stays open until the user closes it (Req 6.9).
            <details key={term.id} className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-bold text-coral-text underline underline-offset-4">
                {terms.length === 1 ? "What does this mean?" : `What does “${term.title}” mean?`}
              </summary>
              <div className="mb-2 rounded-2xl bg-card p-4">
                <p className="font-bold">{term.title}</p>
                <p className="mt-1">{term.plain}</p>
              </div>
            </details>
          ))}
          <p className="mt-1 text-sm text-ink-soft">{DISCLAIMER}</p>
        </div>
      )}
    </section>
  );
}
