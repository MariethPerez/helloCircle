// Top of the club detail card: icon, program (the page's h1), organization
// and the same summary chips as the Find card (prototype: detail-wide-v1.png).
import { Clock, MapPin, ShieldCheck } from "lucide-react";
import { Chip, TypeIcon, TypeTag } from "@/components/TypeIcon";
import type { Club } from "@/lib/club-schema";
import { eligibilityLabel, sessionChip } from "@/lib/format";

export function ClubHeader({ club, placeLabel }: { club: Club; placeLabel: string }) {
  return (
    <header>
      <div className="flex items-center gap-4">
        <TypeIcon section={club.section} size="lg" />
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold lg:text-4xl">{club.program}</h1>
          <p className="text-ink-soft lg:text-xl">{club.organization}</p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Club summary">
        <li>
          <TypeTag section={club.section} />
        </li>
        <li>
          <Chip icon={Clock}>{sessionChip(club.sessions)}</Chip>
        </li>
        <li>
          <Chip icon={MapPin}>{placeLabel}</Chip>
        </li>
        <li>
          <Chip icon={ShieldCheck}>{eligibilityLabel(club.eligibilityCategory)}</Chip>
        </li>
        {club.programType === "esl_class" && (
          <li>
            <Chip>ESL class</Chip>
          </li>
        )}
        {club.outsideToronto && (
          <li>
            <Chip>Outside Toronto</Chip>
          </li>
        )}
      </ul>
    </header>
  );
}
