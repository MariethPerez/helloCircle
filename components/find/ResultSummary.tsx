"use client";
// "12 clubs found", the active filters as removable chips, and the
// empty state with "Undo last filter" / "Clear all filters" (Req 1.7, 2.6).
import { X } from "lucide-react";
import { DAY_OPTIONS, PROGRAM_OPTIONS, TIME_OPTIONS, WHO_OPTIONS, optionText } from "@/components/find/filterOptions";
import type { Filters } from "@/lib/filters";

interface Props {
  count: number;
  filters: Filters;
  areaText: string;
  canUndo: boolean;
  onChange: (patch: Partial<Filters>) => void;
  onUndo: () => void;
  onClearAll: () => void;
}

/** One chip per active filter, each with the change that removes it. */
function activeFilters(filters: Filters, areaText: string): { text: string; clear: Partial<Filters> }[] {
  const chips: { text: string; clear: Partial<Filters> }[] = [];
  if (filters.day) chips.push({ text: optionText(DAY_OPTIONS, filters.day), clear: { day: undefined } });
  if (filters.timeOfDay) chips.push({ text: optionText(TIME_OPTIONS, filters.timeOfDay), clear: { timeOfDay: undefined } });
  if (filters.near) chips.push({ text: areaText, clear: { near: undefined } });
  if (filters.status) chips.push({ text: optionText(WHO_OPTIONS, filters.status), clear: { status: undefined } });
  if (filters.programType) chips.push({ text: optionText(PROGRAM_OPTIONS, filters.programType), clear: { programType: undefined } });
  if (filters.womenOnly) chips.push({ text: "Women only", clear: { womenOnly: false } });
  if (filters.includeOutsideToronto) chips.push({ text: "Including outside Toronto", clear: { includeOutsideToronto: false } });
  return chips;
}

const secondaryButton = "inline-flex min-h-11 items-center justify-center rounded-full border-2 border-chip bg-card px-5 font-bold hover:bg-chip";

export function ResultSummary({ count, filters, areaText, canUndo, onChange, onUndo, onClearAll }: Props) {
  const chips = activeFilters(filters, areaText);

  return (
    <div className="mb-4">
      {/* aria-live: screen readers announce the new count when filters change. */}
      <h2 id="results-heading" className="text-lg font-extrabold lg:text-xl" aria-live="polite">
        {count} {count === 1 ? "club" : "clubs"} found
      </h2>
      <p className="text-sm text-ink-soft lg:text-base">Schedules may have changed. Confirm with the organization.</p>

      {chips.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Active filters">
          {chips.map((chip) => (
            <li key={chip.text}>
              <button
                type="button"
                onClick={() => onChange(chip.clear)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-coral-tint px-4 font-bold"
              >
                {chip.text}
                <X className="size-4" aria-hidden="true" />
                <span className="sr-only">(remove filter)</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {count === 0 && (
        <div className="mt-4 rounded-3xl bg-card p-5 shadow-sm">
          <p className="text-lg font-bold">No clubs match all these filters.</p>
          <p className="mt-1 text-ink-soft">Try removing one filter, or choose another day or time.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {canUndo && (
              <button type="button" onClick={onUndo} className="min-h-12 rounded-full bg-coral-strong px-6 font-bold text-white hover:brightness-95">
                Undo last filter
              </button>
            )}
            <button type="button" onClick={onClearAll} className={secondaryButton}>
              Clear all filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
