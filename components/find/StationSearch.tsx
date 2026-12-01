"use client";
// Pick a subway station by typing part of its name. Searches only the local
// station list (data/ttc-stations.json); nothing typed here leaves the page.
import { forwardRef, useState } from "react";
import { TrainFront } from "lucide-react";
import type { Station } from "@/lib/clubs";
import { matchStations } from "@/lib/stations";

interface Props {
  stations: Station[];
  onPick: (station: Station) => void;
}

// forwardRef lets the parent move keyboard focus into this text box
// (used when "Near me" fails).
export const StationSearch = forwardRef<HTMLInputElement, Props>(function StationSearch({ stations, onPick }, ref) {
  const [text, setText] = useState("");
  const suggestions = matchStations(stations, text);

  return (
    <div>
      <label htmlFor="station-search" className="mb-1 block font-bold">
        Subway station
      </label>
      <input
        ref={ref}
        id="station-search"
        type="search"
        autoComplete="off"
        placeholder="Type a station name, e.g. Christie"
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-describedby="station-help"
        className="min-h-12 w-full rounded-full border-2 border-chip bg-card px-5 text-lg"
      />
      <p id="station-help" className="mt-1 text-sm text-ink-soft">
        {text && suggestions.length === 0 ? "No station with that name. Try fewer letters." : "Choose a station from the list."}
      </p>
      {suggestions.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1" aria-label="Matching stations">
          {suggestions.map((station) => (
            <li key={station.name}>
              <button
                type="button"
                onClick={() => {
                  onPick(station);
                  setText("");
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-lg hover:bg-chip"
              >
                <TrainFront className="size-5 shrink-0" aria-hidden="true" />
                {station.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
