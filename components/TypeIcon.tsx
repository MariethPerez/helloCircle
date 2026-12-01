// The coloured icon circle and the type tag shown on every club, as in the
// prototype: teal book for libraries, amber people for agencies, violet
// church for faith-based organizations. The tag always carries the word,
// so colour is never the only way to tell types apart (docs/prd.md, section 6).
import { BookOpen, Church, Users } from "lucide-react";
import type { Section } from "@/lib/club-schema";
import { sectionLabel } from "@/lib/format";

const CIRCLE: Record<Section, string> = {
  library: "bg-library",
  agency: "bg-agency",
  faith: "bg-faith",
};
const TAG: Record<Section, string> = {
  library: "bg-library-tint text-library",
  agency: "bg-agency-tint text-agency",
  faith: "bg-faith-tint text-faith",
};
const ICON = { library: BookOpen, agency: Users, faith: Church };

export function TypeIcon({ section, size = "md" }: { section: Section; size?: "md" | "lg" }) {
  const Icon = ICON[section];
  // Phone first: a 40px circle on cards (56px on wide screens); larger on the detail page.
  const box = size === "lg" ? "size-14 lg:size-18" : "size-10 lg:size-14";
  return (
    <span className={`${CIRCLE[section]} ${box} inline-flex shrink-0 items-center justify-center rounded-full text-white`} aria-hidden="true">
      <Icon className="size-1/2" strokeWidth={2} />
    </span>
  );
}

export function TypeTag({ section }: { section: Section }) {
  return <span className={`${TAG[section]} inline-flex items-center rounded-full px-3 py-0.5 text-sm font-bold lg:py-1`}>{sectionLabel(section)}</span>;
}

/** A neutral chip with an icon, e.g. the clock, map pin and shield chips. */
export function Chip({ icon: Icon, children }: { icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-chip px-3 py-1 text-sm">
      {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}
