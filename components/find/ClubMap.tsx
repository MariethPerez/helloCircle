"use client";
// The Find map (Leaflet + OpenStreetMap). FindView loads this file with
// next/dynamic and `ssr: false`, so the Leaflet code downloads only in the
// browser and only when the map is actually shown: on a phone the list
// appears first and never waits for the map (Req 6.11).
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { Section } from "@/lib/club-schema";
import type { ClubMatch } from "@/lib/filters";
import { pinLabel } from "@/lib/format";
import { OSM_ATTRIBUTION, OSM_TILES } from "@/lib/map";

const TORONTO: [number, number] = [43.7, -79.4];

interface Props {
  matches: ClubMatch[];
  selectedId?: string;
  onSelect: (id: string) => void;
  /** Phone map view: fills the screen, no rounded corners. */
  fullScreen?: boolean;
}

// Map pins are small HTML pills ("Thu 6:00 PM"), styled in globals.css.
// The label comes from our own data, but it is still escaped before going into HTML.
const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

// Zoomed out, many clubs are close together and labelled pills would cover
// each other, so they are drawn as small coloured dots. From this zoom level
// on, each club shows its pill with the session ("Thu 6:00 PM").
const LABEL_ZOOM = 13;

function pinIcon(label: string, section: Section, selected: boolean, showLabel: boolean): L.DivIcon {
  // The selected club always shows its pill, so it stands out at any zoom.
  const html =
    showLabel || selected
      ? `<span class="club-pin club-pin-${section}${selected ? " club-pin-selected" : ""}">${escapeHtml(label)}</span>`
      : `<span class="club-dot club-dot-${section}"></span>`;
  return L.divIcon({
    className: "", // no default Leaflet box
    html,
    iconSize: undefined, // size comes from the CSS
    iconAnchor: [0, 0],
  });
}

/** Keeps track of the map's zoom level. */
function ZoomWatcher({ onZoom }: { onZoom: (zoom: number) => void }) {
  useMapEvents({ zoomend: (event) => onZoom(event.target.getZoom()) });
  return null;
}

// The middle value of a list of numbers (half are smaller, half larger).
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Zooms the map to the pins whenever the results change. Toronto is wide and
 * a phone screen is tall and narrow, so "show every pin" leaves the city tiny
 * with empty space above and below. The map never zooms out further than
 * `minZoom`; when it would, it centres on where most clubs are (the median
 * point) instead, and the user can drag to see the clubs at the edges.
 */
function FitToPins({ points, minZoom }: { points: [number, number][]; minZoom: number }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join(";");
  useEffect(() => {
    if (points.length === 0) return;
    // The map's box may have changed size since it was created (sticky column,
    // Map/List switch); without this, Leaflet fits the pins to the old size.
    map.invalidateSize();
    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }
    const fitZoom = map.getBoundsZoom(points, false, L.point(24, 24));
    if (fitZoom >= minZoom) map.fitBounds(points, { padding: [24, 24], maxZoom: 14 });
    else map.setView([median(points.map((p) => p[0])), median(points.map((p) => p[1]))], minZoom);
    // `key` changes only when the pins change, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map, minZoom]);
  return null;
}

export default function ClubMap({ matches, selectedId, onSelect, fullScreen = false }: Props) {
  const [tilesFailed, setTilesFailed] = useState(false);
  const [zoom, setZoom] = useState(11);
  const showLabels = zoom >= LABEL_ZOOM;
  const mapped = useMemo(() => matches.filter((m) => m.club.lat !== undefined && m.club.lng !== undefined), [matches]);
  const notOnMap = matches.length - mapped.length;

  return (
    <div className={`relative h-full w-full overflow-hidden bg-chip ${fullScreen ? "" : "rounded-3xl"}`}>
      <MapContainer center={TORONTO} zoom={11} scrollWheelZoom className="h-full w-full" aria-label="Map of the clubs found">
        <TileLayer
          url={OSM_TILES}
          attribution={OSM_ATTRIBUTION}
          className="club-tiles"
          eventHandlers={{ tileerror: () => setTilesFailed(true) }}
        />
        {mapped.map(({ club, sessions }) => (
          <Marker
            key={club.id}
            position={[club.lat!, club.lng!]}
            icon={pinIcon(pinLabel(sessions), club.section, club.id === selectedId, showLabels)}
            zIndexOffset={club.id === selectedId ? 1000 : 0}
            title={`${club.program}, ${club.organization}`}
            alt={`${club.program}, ${club.organization}`}
            keyboard
            eventHandlers={{ click: () => onSelect(club.id) }}
          />
        ))}
        <FitToPins points={mapped.map((m) => [m.club.lat!, m.club.lng!])} minZoom={fullScreen ? 11 : 10} />
        <ZoomWatcher onZoom={setZoom} />
      </MapContainer>


      {/* Notes sit to the right of Leaflet's zoom buttons (left-14), never over them. */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 left-14 z-[1000] flex flex-col items-start gap-1.5">
        {notOnMap > 0 && (
          <p className="rounded-2xl bg-card/95 px-3 py-1 text-sm shadow-sm">
            {notOnMap} {notOnMap === 1 ? "club is" : "clubs are"} online or have no address, so not on the map.
          </p>
        )}
        {!showLabels && mapped.length > 1 && (
          <p className="rounded-full bg-card/95 px-3 py-1 text-sm shadow-sm">Zoom in to see the times.</p>
        )}
      </div>
      {tilesFailed && (
        <p role="status" className="absolute inset-x-3 bottom-3 z-[1000] rounded-2xl bg-card px-4 py-3 shadow-sm">
          The map could not load. The list still shows every club.
        </p>
      )}
    </div>
  );
}
