import { ClubCard } from "@/components/ClubCard";
import type { ClubMatch } from "@/lib/filters";

interface Props {
  matches: ClubMatch[];
  placeLabels: Record<string, string>;
  selectedId?: string;
  onSelect: (id: string) => void;
}

export function ClubList({ matches, placeLabels, selectedId, onSelect }: Props) {
  return (
    <ol className="flex flex-col gap-3 lg:gap-4" aria-label="Clubs">
      {matches.map((match) => (
        <li key={match.club.id}>
          <ClubCard
            match={match}
            placeLabel={placeLabels[match.club.id]}
            selected={match.club.id === selectedId}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ol>
  );
}
