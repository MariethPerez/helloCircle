"use client";
// The small map under a club's address: one pin, no scroll-wheel zoom (so
// scrolling the page never gets stuck in the map). Loaded with next/dynamic
// and `ssr: false` by MiniMapLoader, because Leaflet only works in a browser.
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import type { Section } from "@/lib/club-schema";
import { OSM_ATTRIBUTION, OSM_TILES } from "@/lib/map";

interface Props {
  lat: number;
  lng: number;
  section: Section;
  label: string;
}

export default function MiniMap({ lat, lng, section, label }: Props) {
  const icon = L.divIcon({
    className: "",
    html: `<span class="club-dot club-dot-${section}"></span>`,
    iconSize: undefined,
    iconAnchor: [0, 0],
  });

  return (
    <MapContainer
      center={[lat, lng]}
      zoom={15}
      scrollWheelZoom={false}
      className="h-44 w-full rounded-2xl lg:h-56"
      aria-label={`Map showing where ${label} meets`}
    >
      <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} className="club-tiles" />
      <Marker position={[lat, lng]} icon={icon} alt={label} keyboard={false} />
    </MapContainer>
  );
}
