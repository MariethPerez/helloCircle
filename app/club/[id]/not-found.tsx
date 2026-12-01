// Shown when /club/<id> does not match any club (Req 5.7).
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function ClubNotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="rounded-3xl bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold">Club not found</h1>
        <p className="mt-2 text-ink-soft">This club is not in our list. The link may be old or have a typo.</p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-coral-strong px-6 font-bold text-white hover:brightness-95"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          See all clubs
        </Link>
      </div>
    </div>
  );
}
