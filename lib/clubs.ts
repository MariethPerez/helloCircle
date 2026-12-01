// Loads the checked data files and validates them with zod.
//
// Used by Server Components (app/page.tsx, app/club/[id]/page.tsx), so the
// parsing happens on the server while the pages are built: if a data file is
// invalid, `next build` fails instead of showing broken data to users.
import { z } from "zod";
import clubsJson from "@/data/clubs.json";
import stationsJson from "@/data/ttc-stations.json";
import { ClubListSchema, type Club } from "@/lib/club-schema";

export const StationSchema = z.strictObject({
  name: z.string().trim().min(1),
  lat: z.number().min(43).max(44.2), // Toronto area
  lng: z.number().min(-80).max(-78.9),
});

export const StationListSchema = z
  .array(StationSchema)
  .min(1)
  .superRefine((stations, ctx) => {
    const seen = new Set<string>();
    stations.forEach((s, i) => {
      if (seen.has(s.name)) ctx.addIssue({ code: "custom", path: [i, "name"], message: `duplicate station "${s.name}"` });
      seen.add(s.name);
    });
  });

export type Station = z.infer<typeof StationSchema>;

// Parsed once and then reused (memoized), like a module-level cache in Python.
let clubs: Club[] | undefined;
let clubsById: Map<string, Club> | undefined;
let stations: Station[] | undefined;

export function getClubs(): Club[] {
  clubs ??= ClubListSchema.parse(clubsJson);
  return clubs;
}

export function getClub(id: string): Club | undefined {
  clubsById ??= new Map(getClubs().map((club) => [club.id, club]));
  return clubsById.get(id);
}

export function getStations(): Station[] {
  stations ??= StationListSchema.parse(stationsJson);
  return stations;
}
