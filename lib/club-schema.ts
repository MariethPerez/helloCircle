// The shape of one club record in data/clubs.json.
//
// zod plays the role pydantic plays in Python: you describe the data once,
// and you get both a runtime validator (ClubSchema.safeParse(data)) and a
// TypeScript type (z.infer<typeof ClubSchema>) from the same description.
// The verify script uses this schema now; the app will use it later.
import { z } from "zod";

// `as const` keeps these as exact string literals ("agency"), not just
// `string`, so z.enum and TypeScript know the only allowed values.
export const SECTIONS = ["agency", "library", "faith"] as const;
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const FREQUENCIES = ["weekly", "biweekly", "monthly", "irregular"] as const;
export const FORMATS = ["in_person", "virtual", "hybrid"] as const;
export const PROGRAM_TYPES = ["conversation", "esl_class", "other"] as const;
export const ELIGIBILITY_CATEGORIES = [
  "open", // anyone can join
  "priority_ircc", // open to all, priority for PR / refugees
  "ircc_eligible", // only PR, convention refugees, protected persons (and similar)
  "ircc_and_claimants", // PR / refugees, and refugee claimants too
  "members_only", // must be a client or member of the organization
  "not_stated", // the PDF table gives no eligibility
] as const;
export const AUDIENCES = ["women", "seniors_55", "adults_18", "families", "students"] as const;

export const SOURCE = "NETLIP directory, 2nd edition, Dec. 2025" as const;

const TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/; // "HH:MM"
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/; // "tno-thorncliffe-ecc"

// Fixed-width "HH:MM" strings compare correctly as text ("09:30" < "17:00").
const nonEmpty = z.string().trim().min(1);

// z.strictObject = like a pydantic model with extra="forbid":
// any key not listed here (for example "email" or "contact") is an error.
// This is the main guard against staff names and contact details sneaking in.
export const SessionSchema = z
  .strictObject({
    day: z.enum(DAYS).optional(), // absent when the PDF gives no day ("TBD")
    start: z.string().regex(TIME_24H).optional(),
    end: z.string().regex(TIME_24H).optional(),
    frequency: z.enum(FREQUENCIES),
  })
  // superRefine = a check that looks at several fields together,
  // like a pydantic @model_validator.
  .superRefine((s, ctx) => {
    if (s.start && s.end && s.end <= s.start) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "end must be later than start" });
    }
    if (!s.day && s.frequency !== "irregular") {
      ctx.addIssue({ code: "custom", path: ["frequency"], message: 'a session with no day must be "irregular"' });
    }
  });

export const ClubSchema = z
  .strictObject({
    id: z.string().regex(SLUG),
    organization: nonEmpty,
    program: nonEmpty,
    section: z.enum(SECTIONS),
    alsoListedIn: z.array(z.enum(SECTIONS)),
    libraryPartner: nonEmpty.optional(),
    programType: z.enum(PROGRAM_TYPES),
    eligibilityOriginal: z.string(), // "" when the table has no eligibility column
    eligibilityCategory: z.enum(ELIGIBILITY_CATEGORIES),
    audience: z.array(z.enum(AUDIENCES)),
    format: z.enum(FORMATS),
    address: nonEmpty.optional(),
    lat: z.number().min(41).max(57).optional(), // Ontario bounds
    lng: z.number().min(-96).max(-74).optional(),
    outsideToronto: z.boolean(),
    areaOriginal: z.string().optional(), // as listed; never used for the map
    scheduleOriginal: nonEmpty,
    sessions: z.array(SessionSchema).min(1),
    notes: z.string().optional(),
    howToJoinUrl: z.url({ protocol: /^https?$/ }).optional(),
    linkSource: z.enum(["netlip", "official_site"]).optional(),
    linkCheckedOn: z.iso.date().optional(), // "YYYY-MM-DD"
    sourcePage: z.number().int().min(4).max(39),
    source: z.literal(SOURCE),
    lastVerified: z.iso.date(),
  })
  .superRefine((c, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    if ((c.lat === undefined) !== (c.lng === undefined)) {
      issue("lat", "lat and lng must be both present or both absent");
    }
    if (c.alsoListedIn.includes(c.section)) {
      issue("alsoListedIn", "alsoListedIn must not repeat the club's own section");
    }
    if (c.libraryPartner && c.section !== "library" && !c.alsoListedIn.includes("library")) {
      issue("libraryPartner", "libraryPartner is only allowed on library clubs");
    }
    if (c.howToJoinUrl && !c.linkSource) {
      issue("linkSource", "linkSource is required when howToJoinUrl is set");
    }
    if (c.linkSource && !c.howToJoinUrl) {
      issue("howToJoinUrl", "howToJoinUrl is required when linkSource is set");
    }
    if (c.linkSource === "official_site" && !c.linkCheckedOn) {
      issue("linkCheckedOn", "linkCheckedOn is required for links added from an official site");
    }
  });

export const ClubListSchema = z.array(ClubSchema);

// z.infer turns the schema into a TypeScript type, so the type and the
// validation rules can never drift apart.
export type Club = z.infer<typeof ClubSchema>;
export type Session = z.infer<typeof SessionSchema>;
export type Section = (typeof SECTIONS)[number];

// Canadian postal code, e.g. "M4H 1C3". Toronto codes all start with "M".
const POSTAL_CODE = /\b([A-Z])\d[A-Z]\s?\d[A-Z]\d\b/i;
const TORONTO_PLACES = /\b(Toronto|North York|Scarborough|Etobicoke|East York|York),?\s+(ON|Ontario)\b/i;
const OTHER_PLACES = /\b(Oakville|Richmond Hill|Thornhill|Markham|Mississauga|Brampton|Vaughan|Port Elgin)\b/i;

/**
 * Is this address inside the City of Toronto?
 * Returns true or false when the address says so, and undefined when it
 * cannot tell (for example "Bloor-Gladstone Library" with no city or postal code).
 */
export function isTorontoAddress(address: string): boolean | undefined {
  const postal = address.match(POSTAL_CODE);
  if (postal) return postal[1].toUpperCase() === "M";
  if (OTHER_PLACES.test(address)) return false;
  if (TORONTO_PLACES.test(address)) return true;
  return undefined;
}
