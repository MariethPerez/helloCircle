import type { Metadata } from "next";
import { AskView } from "@/components/ask/AskView";

export const metadata: Metadata = {
  title: "Ask – Hello Circle In",
  description: "Ask in plain English and get real English clubs in Toronto from the NETLIP directory.",
};

// The Ask page. This part is static; AskView runs in the browser and talks
// to POST /api/ask.
export default function AskPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-5 lg:px-8 lg:py-10">
      <h1 className="text-2xl leading-tight font-extrabold lg:text-5xl">Ask about English clubs</h1>
      <p className="mt-1 text-[0.9375rem] text-ink-soft lg:text-xl">
        Ask in plain English. We answer with real clubs from the directory.
      </p>
      <AskView />
    </div>
  );
}
