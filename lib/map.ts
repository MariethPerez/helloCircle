// Shared map settings for the Find map and the detail page's small map.
// OpenStreetMap tiles are free and need no key; their use requires this
// attribution (Req 3.5). Light demo use is within the OSM tile policy.
export const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** A link that opens the place on openstreetmap.org (works on any phone, no app needed). */
export function openInMapsUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}
