"use client";
// A panel that slides up from the bottom on a phone (a centered panel on
// wide screens). It uses the browser's own <dialog> element in "modal" mode,
// which already traps focus inside, closes with ESC, hides the page behind it
// from screen readers, and returns focus to the button that opened it.
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  onClear?: () => void;
  children: React.ReactNode;
}

export function BottomSheet({ open, title, onClose, onClear, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  // Keep the real <dialog> in sync with the `open` prop.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onClose={onClose} // fires on ESC and on dialog.close()
      onClick={(event) => {
        // A click on the dark backdrop lands on the <dialog> itself: close.
        if (event.target === ref.current) onClose();
      }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-3xl bg-card p-0 text-ink backdrop:bg-ink/40 lg:m-auto lg:max-w-md lg:rounded-3xl"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-chip px-5 py-3">
          <h2 id="sheet-title" className="text-lg font-extrabold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-chip">
            <X className="size-5" aria-hidden="true" />
            <span className="sr-only">Close</span>
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4">{children}</div>

        <div className="flex gap-3 border-t border-chip px-5 py-3">
          {onClear && (
            <button type="button" onClick={onClear} className="min-h-12 flex-1 rounded-full border-2 border-chip font-bold hover:bg-chip">
              Clear
            </button>
          )}
          <button type="button" onClick={onClose} className="min-h-12 flex-1 rounded-full bg-coral-strong font-bold text-white hover:brightness-95">
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
