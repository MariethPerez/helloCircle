import { FindView } from "@/components/find/FindView";
import { Bubbles } from "@/components/Logo";
import { getClubs, getStations } from "@/lib/clubs";
import { placeLabel } from "@/lib/format";

// The Find page. This part runs on the server at build time: it loads and
// validates the data, then hands it to FindView, which runs in the browser.
export default function FindPage() {
  const clubs = getClubs();
  const stations = getStations();
  // Computed once here so the browser does not repeat it for every club.
  const placeLabels = Object.fromEntries(clubs.map((club) => [club.id, placeLabel(club, stations)]));

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 lg:px-8 lg:py-10">
      <div className="flex items-center gap-5">
        {/* The big illustration only on wide screens; on a phone the header logo is enough. */}
        <Bubbles className="hidden h-20 w-24 shrink-0 lg:block" />
        <div>
          <h1 className="text-2xl leading-tight font-extrabold lg:text-5xl">Find an English club</h1>
          <p className="mt-1 text-[0.9375rem] text-ink-soft lg:text-xl">
            Practice English with friendly people. Most clubs are free and relaxed.
          </p>
        </div>
      </div>

      <FindView clubs={clubs} stations={stations} placeLabels={placeLabels} />
    </div>
  );
}
