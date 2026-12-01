"use client";
// The filters, phone first:
// - Phone (base): one row of pills that scrolls sideways; each pill opens a
//   BottomSheet with its choices.
// - Wide screen (lg:): the prototype's white panel with four labelled selects,
//   then "More options" and the area/near choices.
// Both use the same option lists (filterOptions.ts) and the same `onChange`.
import { useState } from "react";
import { ChevronDown, Crosshair, SlidersHorizontal } from "lucide-react";
import { BottomSheet } from "@/components/find/BottomSheet";
import {
  DAY_OPTIONS,
  PROGRAM_OPTIONS,
  TIME_OPTIONS,
  WHO_OPTIONS,
  optionText,
  type Option,
} from "@/components/find/filterOptions";
import type { Filters } from "@/lib/filters";

type SheetKey = "day" | "time" | "area" | "who" | "more";

interface Props {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  /** The Area choices (Anywhere, Near me, a station, Online), built in task 6.3. */
  areaChooser: React.ReactNode;
  areaText: string;
}

const pillBase = "inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 rounded-full border-2 px-4 font-bold whitespace-nowrap";
const pillIdle = "border-chip bg-card";
const pillActive = "border-coral bg-coral-tint";

export function FilterBar({ filters, onChange, areaChooser, areaText }: Props) {
  const [sheet, setSheet] = useState<SheetKey | null>(null);
  const close = () => setSheet(null);
  const moreCount = (filters.programType ? 1 : 0) + (filters.womenOnly ? 1 : 0) + (filters.includeOutsideToronto ? 1 : 0);

  const pills: { key: SheetKey; text: string; active: boolean; label: string }[] = [
    { key: "day", label: "Day", text: filters.day ? optionText(DAY_OPTIONS, filters.day) : "Day", active: !!filters.day },
    { key: "time", label: "Time", text: filters.timeOfDay ? optionText(TIME_OPTIONS, filters.timeOfDay) : "Time", active: !!filters.timeOfDay },
    { key: "area", label: "Area", text: filters.near ? areaText : "Area", active: !!filters.near },
    { key: "who", label: "Who can join", text: filters.status ? optionText(WHO_OPTIONS, filters.status) : "Who can join", active: !!filters.status },
  ];

  return (
    <div>
      {/* ---------- Phone: swipeable pills ---------- */}
      {/* scroll-px-4 keeps the 16px side margin when a pill snaps into place. */}
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-2 lg:hidden" aria-label="Filters">
        {/* "Near me" first, as on wide screens: it opens the Area panel, where the
            privacy line is shown before the browser asks for the location (Req 4.6). */}
        <li>
          <button
            type="button"
            onClick={() => setSheet("area")}
            aria-haspopup="dialog"
            className={`${pillBase} ${filters.near && filters.near.kind !== "online" ? pillActive : pillIdle}`}
          >
            <Crosshair className="size-4" aria-hidden="true" />
            Near me
          </button>
        </li>
        {pills.map((pill) => (
          <li key={pill.key}>
            <button
              type="button"
              onClick={() => setSheet(pill.key)}
              aria-haspopup="dialog"
              aria-label={`${pill.label}: ${pill.active ? pill.text : "any"}`}
              className={`${pillBase} ${pill.active ? pillActive : pillIdle}`}
            >
              {pill.text}
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => setSheet("more")}
            aria-haspopup="dialog"
            className={`${pillBase} ${moreCount ? pillActive : pillIdle}`}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            More{moreCount ? ` (${moreCount})` : ""}
          </button>
        </li>
      </ul>

      <BottomSheet open={sheet === "day"} title="Day" onClose={close} onClear={() => onChange({ day: undefined })}>
        <RadioList name="day" options={DAY_OPTIONS} value={filters.day} onPick={(v) => onChange({ day: v || undefined })} />
      </BottomSheet>
      <BottomSheet open={sheet === "time"} title="Time of day" onClose={close} onClear={() => onChange({ timeOfDay: undefined })}>
        <RadioList name="time" options={TIME_OPTIONS} value={filters.timeOfDay} onPick={(v) => onChange({ timeOfDay: v || undefined })} />
      </BottomSheet>
      <BottomSheet open={sheet === "area"} title="Area" onClose={close} onClear={() => onChange({ near: undefined })}>
        {areaChooser}
      </BottomSheet>
      <BottomSheet open={sheet === "who"} title="Who can join" onClose={close} onClear={() => onChange({ status: undefined })}>
        <p className="mb-3 text-ink-soft">Choose your status to hide clubs you cannot join. Nothing is saved.</p>
        <RadioList name="who" options={WHO_OPTIONS} value={filters.status} onPick={(v) => onChange({ status: v || undefined })} />
      </BottomSheet>
      <BottomSheet
        open={sheet === "more"}
        title="More options"
        onClose={close}
        onClear={() => onChange({ programType: undefined, womenOnly: false, includeOutsideToronto: false })}
      >
        <MoreOptions filters={filters} onChange={onChange} />
      </BottomSheet>

      {/* ---------- Wide screen: the prototype's filter panel ---------- */}
      <div className="hidden rounded-3xl bg-card p-6 shadow-sm lg:block">
        <div className="grid grid-cols-4 gap-4">
          <SelectField label="Day" options={DAY_OPTIONS} value={filters.day} onPick={(v) => onChange({ day: v || undefined })} />
          <SelectField label="Time" options={TIME_OPTIONS} value={filters.timeOfDay} onPick={(v) => onChange({ timeOfDay: v || undefined })} />
          <div>
            <span className="mb-1 block font-bold text-ink-soft">Area</span>
            <button
              type="button"
              onClick={() => setSheet("area")}
              aria-haspopup="dialog"
              className="flex min-h-12 w-full items-center justify-between rounded-full border-2 border-chip px-5 text-left text-lg"
            >
              {filters.near ? areaText : "Anywhere"}
              <ChevronDown className="size-5" aria-hidden="true" />
            </button>
          </div>
          <SelectField label="Who can join" options={WHO_OPTIONS} value={filters.status} onPick={(v) => onChange({ status: v || undefined })} />
        </div>

        {/* The prototype's "Near me" pill opens the same Area panel. */}
        <button
          type="button"
          onClick={() => setSheet("area")}
          aria-haspopup="dialog"
          className={`mt-4 mr-3 ${pillBase} ${filters.near && filters.near.kind !== "online" ? pillActive : pillIdle}`}
        >
          <Crosshair className="size-4" aria-hidden="true" />
          Near me
        </button>

        {/* <details> stays open until the user closes it (Req 6.9). */}
        <details className="mt-4 inline-block align-top">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border-2 border-chip px-5 font-bold">
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            More options{moreCount ? ` (${moreCount})` : ""}
          </summary>
          <div className="mt-3 max-w-md">
            <MoreOptions filters={filters} onChange={onChange} />
          </div>
        </details>
      </div>
    </div>
  );
}

function RadioList<T extends string>({
  name,
  options,
  value,
  onPick,
}: {
  name: string;
  options: Option<T>[];
  value: T | undefined;
  onPick: (value: T | "") => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{name}</legend>
      {options.map((option) => (
        <label key={option.value || "any"} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-chip">
          <input
            type="radio"
            name={name}
            className="size-5 accent-coral-strong"
            checked={(value ?? "") === option.value}
            onChange={() => onPick(option.value)}
          />
          <span className="text-lg">{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function SelectField<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: Option<T>[];
  value: T | undefined;
  onPick: (value: T | "") => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-bold text-ink-soft">{label}</span>
      <span className="relative block">
        <select
          value={value ?? ""}
          onChange={(event) => onPick(event.target.value as T | "")}
          className="min-h-12 w-full appearance-none rounded-full border-2 border-chip bg-card px-5 pr-10 text-lg"
        >
          {options.map((option) => (
            <option key={option.value || "any"} value={option.value}>
              {option.short ?? option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2" aria-hidden="true" />
      </span>
    </label>
  );
}

function MoreOptions({ filters, onChange }: { filters: Filters; onChange: (patch: Partial<Filters>) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-1 font-bold">Kind of program</legend>
        <RadioList
          name="program"
          options={PROGRAM_OPTIONS}
          value={filters.programType}
          onPick={(v) => onChange({ programType: v || undefined })}
        />
      </fieldset>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-chip">
        <input
          type="checkbox"
          className="size-5 accent-coral-strong"
          checked={filters.womenOnly}
          onChange={(event) => onChange({ womenOnly: event.target.checked })}
        />
        <span className="text-lg">Women-only clubs</span>
      </label>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-chip">
        <input
          type="checkbox"
          className="size-5 accent-coral-strong"
          checked={filters.includeOutsideToronto}
          onChange={(event) => onChange({ includeOutsideToronto: event.target.checked })}
        />
        <span className="text-lg">Include clubs outside Toronto</span>
      </label>
    </div>
  );
}
