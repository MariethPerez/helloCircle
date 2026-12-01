"use client";
// The Area choices: Anywhere, Near me, Near a subway station, Online.
//
// Privacy (Req 4): the browser location is requested only when the user taps
// "Near me", it is kept only in React state on this page, and it is never
// saved or sent anywhere. If the browser refuses, the station search is offered.
import { useRef, useState } from "react";
import { Crosshair } from "lucide-react";
import { StationSearch } from "@/components/find/StationSearch";
import type { Station } from "@/lib/clubs";
import type { Filters } from "@/lib/filters";

type Near = Filters["near"];

interface Props {
  near: Near;
  stations: Station[];
  onChange: (near: Near) => void;
}

const row = "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-2 text-left hover:bg-chip";

export function NearChooser({ near, stations, onChange }: Props) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string>();
  const [stationMode, setStationMode] = useState(near?.kind === "station");
  const stationInput = useRef<HTMLInputElement>(null);

  function useMyLocation() {
    setError(undefined);
    if (!("geolocation" in navigator)) {
      failLocation();
      return;
    }
    setLocating(true);
    // Asked only now, after the tap. The browser shows its own permission prompt.
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setStationMode(false);
        onChange({ kind: "me", label: "you", lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setLocating(false);
        failLocation();
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  function failLocation() {
    setError("We couldn't get your location. You can pick a subway station instead.");
    setStationMode(true);
    // Wait for the station search to appear, then put the cursor in it.
    setTimeout(() => stationInput.current?.focus(), 0);
  }

  return (
    <div className="flex flex-col gap-2">
      <label className={row}>
        <input
          type="radio"
          name="area"
          className="size-5 accent-coral-strong"
          checked={!near && !stationMode}
          onChange={() => {
            setStationMode(false);
            onChange(undefined);
          }}
        />
        <span className="text-lg">Anywhere</span>
      </label>

      <div>
        <button type="button" onClick={useMyLocation} disabled={locating} aria-pressed={near?.kind === "me"} className={row}>
          <Crosshair className="size-5 shrink-0" aria-hidden="true" />
          <span className="text-lg">
            {locating ? "Finding your location…" : near?.kind === "me" ? "Near me (on)" : "Near me"}
          </span>
        </button>
        <p className="px-2 text-sm text-ink-soft">We use your location only to sort clubs by distance. It stays on this phone.</p>
      </div>

      <label className={row}>
        <input
          type="radio"
          name="area"
          className="size-5 accent-coral-strong"
          checked={stationMode || near?.kind === "station"}
          onChange={() => {
            setStationMode(true);
            setTimeout(() => stationInput.current?.focus(), 0);
          }}
        />
        <span className="text-lg">{near?.kind === "station" ? `Near ${near.label} station` : "Near a subway station"}</span>
      </label>

      {error && (
        <p role="alert" className="rounded-2xl bg-coral-tint px-3 py-2">
          {error}
        </p>
      )}

      {stationMode && (
        <div className="px-2 pb-2">
          <StationSearch
            ref={stationInput}
            stations={stations}
            onPick={(station) => onChange({ kind: "station", label: station.name, lat: station.lat, lng: station.lng })}
          />
        </div>
      )}

      <label className={row}>
        <input
          type="radio"
          name="area"
          className="size-5 accent-coral-strong"
          checked={near?.kind === "online"}
          onChange={() => {
            setStationMode(false);
            onChange({ kind: "online" });
          }}
        />
        <span className="text-lg">Online</span>
      </label>
    </div>
  );
}
