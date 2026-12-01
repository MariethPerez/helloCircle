// One club in the Find list.
//
// Phone first (author's choice after the first phone review): a compact card
// so 2–3 clubs fit on one screen. Plain rows with icons instead of pills, the
// type tag and a "See details" link at the bottom, and the whole card is
// tappable. The address and the source are on the club's detail page.
//
// Wide screens (lg:) show the prototype card (docs/prototype/find-wide-v1.png):
// chip row, address, source line and a full-width "See details" button.
import Link from "next/link";
import { ChevronRight, Clock, MapPin, ShieldCheck } from "lucide-react";
import { Chip, TypeIcon, TypeTag } from "@/components/TypeIcon";
import type { ClubMatch } from "@/lib/filters";
import { eligibilityLabel, formatDate, formatDistance, sessionChip } from "@/lib/format";
import { SOURCE_SHORT } from "@/lib/source";

interface Props {
  match: ClubMatch;
  placeLabel: string;
  selected: boolean;
  onSelect: (id: string) => void;
  /** Added to the HTML ids when the same club can appear twice on a page (Ask). */
  idPrefix?: string;
}

export function ClubCard({ match, placeLabel, selected, onSelect, idPrefix = "" }: Props) {
  const { club, distanceKm } = match;
  const href = `/club/${club.id}`;
  const place = distanceKm !== undefined ? `${formatDistance(distanceKm)} · ${placeLabel}` : placeLabel;
  const when = sessionChip(match.sessions);
  const who = eligibilityLabel(club.eligibilityCategory);
  const extras = [club.programType === "esl_class" && "ESL class", club.outsideToronto && "Outside Toronto"].filter(
    (x): x is string => Boolean(x),
  );

  return (
    <article
      id={`${idPrefix}card-${club.id}`}
      aria-labelledby={`${idPrefix}title-${club.id}`}
      onMouseEnter={() => onSelect(club.id)}
      onFocus={() => onSelect(club.id)}
      className={`relative rounded-3xl border-2 bg-card p-4 shadow-sm lg:p-6 ${selected ? "border-coral" : "border-transparent"}`}
    >
      <div className="flex gap-3 lg:gap-4">
        <TypeIcon section={club.section} />
        <div className="min-w-0 flex-1">
          <h2 id={`${idPrefix}title-${club.id}`} className="text-[1.0625rem] leading-snug font-extrabold lg:text-2xl">
            {club.program}
          </h2>
          <p className="text-[0.9375rem] text-ink-soft lg:text-lg">{club.organization}</p>
        </div>
      </div>

      {/* ---------- Phone: compact rows ---------- */}
      <ul className="mt-2 flex flex-col gap-1 text-[0.9375rem] lg:hidden">
        <li className="flex items-start gap-2">
          <Clock className="mt-0.5 size-4 shrink-0 text-ink-soft" aria-hidden="true" />
          <span>{when}</span>
        </li>
        <li className="flex flex-wrap items-start gap-x-3 gap-y-1">
          <span className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-ink-soft" aria-hidden="true" />
            {place}
          </span>
          <span className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ink-soft" aria-hidden="true" />
            {who}
          </span>
        </li>
      </ul>
      <div className="mt-3 flex items-center justify-between gap-2 lg:hidden">
        <span className="flex flex-wrap gap-1.5">
          <TypeTag section={club.section} />
          {extras.map((text) => (
            <span key={text} className="inline-flex items-center rounded-full bg-chip px-3 py-0.5 text-sm">
              {text}
            </span>
          ))}
        </span>
        {/* The link's ::after covers the whole card, so tapping anywhere opens the club. */}
        <Link
          href={href}
          className="inline-flex min-h-11 shrink-0 items-center gap-0.5 font-bold text-coral-text after:absolute after:inset-0 after:rounded-3xl after:content-['']"
        >
          See details
          <span className="sr-only">: {club.program}</span>
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </div>

      {/* ---------- Wide screen: the prototype card ---------- */}
      <div className="hidden lg:block">
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Club summary">
          <li>
            <TypeTag section={club.section} />
          </li>
          <li>
            <Chip icon={Clock}>{when}</Chip>
          </li>
          <li>
            <Chip icon={MapPin}>{place}</Chip>
          </li>
          <li>
            <Chip icon={ShieldCheck}>{who}</Chip>
          </li>
          {extras.map((text) => (
            <li key={text}>
              <Chip>{text}</Chip>
            </li>
          ))}
        </ul>

        <p className="mt-3 text-ink-soft">{club.format === "virtual" ? "Online" : (club.address ?? "Address not listed")}</p>
        <p className="mt-1 text-sm text-ink-soft">
          Source: {SOURCE_SHORT} · Last checked {formatDate(club.lastVerified)}
        </p>

        <Link
          href={href}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-1 rounded-full bg-coral-strong px-6 text-lg font-bold text-white hover:brightness-95"
        >
          See details
          <span className="sr-only">: {club.program}</span>
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
