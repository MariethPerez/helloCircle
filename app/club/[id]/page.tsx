// The club detail page: /club/<id>.
//
// Built at build time for every club (generateStaticParams). With
// cacheComponents on, `dynamicParams` cannot be used, so an id that is not in
// the data is handled here with notFound(), which shows not-found.tsx.
// Sections follow the prototype docs/prototype/detail-wide-v1.png: header,
// when/where, who can join, how to join, more details, source.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ClubHeader } from "@/components/detail/ClubHeader";
import { HowToJoin } from "@/components/detail/HowToJoin";
import { MoreDetails } from "@/components/detail/MoreDetails";
import { SourceLine } from "@/components/detail/SourceLine";
import { WhenWhere } from "@/components/detail/WhenWhere";
import { WhoCanJoin } from "@/components/detail/WhoCanJoin";
import { getClub, getClubs, getStations } from "@/lib/clubs";
import { placeLabel } from "@/lib/format";

export function generateStaticParams() {
  return getClubs().map((club) => ({ id: club.id }));
}

export async function generateMetadata({ params }: PageProps<"/club/[id]">): Promise<Metadata> {
  const { id } = await params;
  const club = getClub(id);
  if (!club) return { title: "Club not found – Hello Circle In" };
  return {
    title: `${club.program} – ${club.organization} | Hello Circle In`,
    description: `Who can join, when it meets and how to join ${club.program} (${club.organization}).`,
  };
}

export default async function ClubPage({ params }: PageProps<"/club/[id]">) {
  const { id } = await params;
  const club = getClub(id);
  if (!club) notFound();
  const place = placeLabel(club, getStations());

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 lg:py-10">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-bold text-coral-text">
        <ArrowLeft className="size-5" aria-hidden="true" />
        All clubs
      </Link>
      <article className="mt-2 rounded-3xl bg-card p-5 shadow-sm lg:p-8">
        <ClubHeader club={club} placeLabel={place} />
        <WhenWhere club={club} placeLabel={place} />
        <WhoCanJoin club={club} />
        <HowToJoin club={club} />
        <MoreDetails club={club} />
        <SourceLine club={club} />
      </article>
    </div>
  );
}
