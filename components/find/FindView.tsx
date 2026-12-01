"use client";
// The interactive part of the Find page. It runs in the browser because it
// reacts to taps (filters, selection, the Map/List switch) and to the
// optional browser location.
//
// State lives here in React (not in the URL). With cacheComponents, Next.js
// keeps this page mounted while the user looks at a club, so the filters,
// the view and the list position are still there when they come back.
//
// Layout, phone first:
// - Phone (base): the list OR the map, switched by a fixed button at the bottom.
// - Wide screen (lg:): list on the left, map on the right.
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronRight, List, Map as MapIcon } from "lucide-react";
import { ClubList } from "@/components/find/ClubList";
import { FilterBar } from "@/components/find/FilterBar";
import { NearChooser } from "@/components/find/NearChooser";
import { ResultSummary } from "@/components/find/ResultSummary";
import type { Club } from "@/lib/club-schema";
import type { Station } from "@/lib/clubs";
import { DEFAULT_FILTERS, filterClubs, type Day, type Filters } from "@/lib/filters";
import { sessionChip, todayInToronto } from "@/lib/format";

// Leaflet only works in the browser, and it is heavy, so it is loaded on demand.
const ClubMap = dynamic(() => import("@/components/find/ClubMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-3xl bg-chip" aria-label="Loading the map" />,
});

interface Props {
  clubs: Club[];
  stations: Station[];
  placeLabels: Record<string, string>;
}

const noSubscribe = () => () => {};

// Today's weekday, read only in the browser. During the build there is no
// "today" (Next.js 16 does not allow new Date() while prerendering), so the
// server snapshot is null and the list uses Monday until the page loads.
function useToday(): Day | null {
  return useSyncExternalStore(noSubscribe, () => todayInToronto(new Date()), () => null);
}

// True on screens 1024px wide or more (Tailwind's `lg:`). False while
// prerendering, so the phone layout is the default (mobile first).
const WIDE = "(min-width: 1024px)";
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
function useIsWide(): boolean {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => false);
}

/** The text shown on the Area pill/button for the current `near` choice. */
function areaText(near: Filters["near"]): string {
  if (!near) return "Anywhere";
  if (near.kind === "online") return "Online";
  if (near.kind === "me") return "Near me";
  return `Near ${near.label}`; // a station
}

export function FindView({ clubs, stations, placeLabels }: Props) {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  // The filters before the last change, for "Undo last filter".
  const [previous, setPrevious] = useState<Filters | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [view, setView] = useState<"list" | "map">("list"); // phone only
  const today = useToday() ?? "mon";
  const isWide = useIsWide();

  function updateFilters(patch: Partial<Filters>) {
    setPrevious(filters);
    setFilters({ ...filters, ...patch });
  }

  function undoLastFilter() {
    if (!previous) return;
    setFilters(previous);
    setPrevious(null);
  }

  // A pin was tapped: select its club; on a wide screen, bring its card into view.
  function selectFromMap(id: string) {
    setSelectedId(id);
    if (isWide) document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Re-runs only when the clubs, filters or day change (like a cached computed value).
  const matches = useMemo(() => filterClubs(clubs, filters, today), [clubs, filters, today]);
  const sortedByDistance = filters.near !== undefined && filters.near.kind !== "online";
  const showMap = isWide || view === "map";
  const selectedMatch = matches.find((m) => m.club.id === selectedId);

  const areaChooser = <NearChooser near={filters.near} stations={stations} onChange={(near) => updateFilters({ near })} />;

  return (
    <>
      <div className="mt-4 lg:mt-8">
        <FilterBar filters={filters} onChange={updateFilters} areaChooser={areaChooser} areaText={areaText(filters.near)} />
        <p className="mt-1 text-sm text-ink-soft lg:mt-3">
          {sortedByDistance ? "Sorted by closest. Your location stays on this phone." : "Sorted by the next session."}
        </p>
      </div>

      <section aria-labelledby="results-heading" className="mt-4 lg:mt-6">
        <ResultSummary
          count={matches.length}
          filters={filters}
          areaText={areaText(filters.near)}
          canUndo={previous !== null}
          onChange={updateFilters}
          onUndo={undoLastFilter}
          onClearAll={() => updateFilters(DEFAULT_FILTERS)}
        />

        <div className="lg:grid lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:gap-8">
          {/* List: always on wide screens; on a phone only in list view. Extra bottom
              padding keeps the last card above the fixed Map/List button. */}
          <div className={`pb-24 lg:block lg:pb-0 ${view === "list" ? "block" : "hidden"}`}>
            <ClubList matches={matches} placeLabels={placeLabels} selectedId={selectedId} onSelect={setSelectedId} />
          </div>

          {/* Map: rendered (and its code downloaded) only when it is visible.
              Phone: full screen over the page. Wide screen: the right column, sticky. */}
          {showMap && (
            <div className={isWide ? "sticky top-4 h-[calc(100dvh-2rem)]" : "fixed inset-x-0 top-[61px] bottom-0 z-[1000] bg-cream"}>
              <ClubMap matches={matches} selectedId={selectedId} onSelect={selectFromMap} fullScreen={!isWide} />
            </div>
          )}
        </div>
      </section>

      {/* Phone only: a preview of the tapped pin's club, above the Map/List button. */}
      {!isWide && view === "map" && selectedMatch && (
        <div className="fixed inset-x-4 bottom-20 z-[1100] rounded-3xl bg-card p-4 shadow-lg">
          <p className="font-extrabold">{selectedMatch.club.program}</p>
          <p className="text-sm text-ink-soft">
            {selectedMatch.club.organization} · {sessionChip(selectedMatch.sessions)}
          </p>
          <Link
            href={`/club/${selectedMatch.club.id}`}
            className="mt-3 flex min-h-11 items-center justify-center gap-1 rounded-full bg-coral-strong font-bold text-white"
          >
            Open
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Phone only: the Map/List switch, fixed within thumb reach. */}
      <button
        type="button"
        onClick={() => setView(view === "list" ? "map" : "list")}
        className="fixed bottom-4 left-1/2 z-[1100] inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-coral-strong px-5 font-bold text-white shadow-lg lg:hidden"
      >
        {view === "list" ? <MapIcon className="size-4" aria-hidden="true" /> : <List className="size-4" aria-hidden="true" />}
        {view === "list" ? "Map" : "List"}
      </button>
    </>
  );
}
