// Station search for the "Near a subway station" choice. Pure function,
// searching only the local list from data/ttc-stations.json.
export type StationLike = { name: string; lat: number; lng: number };

export const MAX_STATION_SUGGESTIONS = 6;

/** Stations whose name contains the text, ignoring case ("bloor" → "Bloor-Yonge"). */
export function matchStations<T extends StationLike>(stations: T[], text: string): T[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [];
  return stations.filter((s) => s.name.toLowerCase().includes(needle)).slice(0, MAX_STATION_SUGGESTIONS);
}
