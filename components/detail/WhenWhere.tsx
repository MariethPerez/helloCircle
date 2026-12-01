// "When" and "Address" rows with a coral icon on the left, as in the
// prototype, plus "Open in maps" and the small map when the club has coordinates.
import { Clock, ExternalLink, Laptop, MapPin } from "lucide-react";
import MiniMap from "@/components/detail/MiniMapLoader";
import type { Club } from "@/lib/club-schema";
import { formatSession } from "@/lib/format";
import { openInMapsUrl } from "@/lib/map";

function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-1 size-5 shrink-0 text-coral-text" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-bold text-ink-soft">{label}</h2>
        {children}
      </div>
    </div>
  );
}

export function WhenWhere({ club, placeLabel }: { club: Club; placeLabel: string }) {
  const hasMap = club.lat !== undefined && club.lng !== undefined;
  // The place label adds the area ("· Etobicoke") unless it would only repeat "Online".
  const addressLine = club.address && placeLabel !== "Online" ? `${club.address} · ${placeLabel}` : club.address;

  return (
    <div className="mt-6 flex flex-col gap-5">
      <Row icon={Clock} label="When">
        <ul className="text-lg">
          {club.sessions.map((session, i) => (
            <li key={i}>{formatSession(session)}</li>
          ))}
        </ul>
      </Row>

      {club.format === "virtual" ? (
        <Row icon={Laptop} label="Where">
          <p className="text-lg">Online</p>
        </Row>
      ) : (
        <Row icon={MapPin} label="Address">
          <p className="text-lg">{addressLine ?? "The directory does not give an address. Ask the organization."}</p>
          {club.format === "hybrid" && <p className="text-ink-soft">You can also join online.</p>}
          {hasMap && (
            <>
              <a
                href={openInMapsUrl(club.lat!, club.lng!)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-bold text-coral-text underline underline-offset-2"
              >
                Open in maps
                <ExternalLink className="size-4" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
              <div className="mt-2">
                <MiniMap lat={club.lat!} lng={club.lng!} section={club.section} label={club.program} />
              </div>
            </>
          )}
        </Row>
      )}
    </div>
  );
}
