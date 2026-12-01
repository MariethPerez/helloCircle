// "How to join" box (prototype: coral-tint box). With a link: one full-width
// button. Without one: the prototype's sentence. Never an email or phone (Req 5.3).
import { ChevronRight } from "lucide-react";
import type { Club } from "@/lib/club-schema";

export function HowToJoin({ club }: { club: Club }) {
  return (
    <section aria-labelledby="join-heading" className="mt-4 rounded-3xl bg-coral-tint p-5">
      <h2 id="join-heading" className="text-lg font-extrabold">
        How to join
      </h2>
      {club.howToJoinUrl ? (
        <>
          <p className="mt-1">The organization explains how to register on its page.</p>
          <a
            href={club.howToJoinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-1 rounded-full bg-coral-strong px-6 text-center text-lg font-bold text-white hover:brightness-95"
          >
            Visit the organization’s page
            <span className="sr-only">(opens in a new tab)</span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </a>
        </>
      ) : (
        <p className="mt-1 text-lg">
          Contact <strong>{club.organization}</strong> and ask about “{club.program}”.
        </p>
      )}
    </section>
  );
}
