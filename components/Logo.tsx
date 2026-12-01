// The two speech bubbles from the prototype: a coral bubble with dots
// behind a teal bubble with lines. Decorative, so it is hidden from
// screen readers (the text "Hello Circle In" sits next to it).
export function Bubbles({ className = "h-8 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 40" className={className} aria-hidden="true" focusable="false">
      {/* coral bubble */}
      <path d="M4 2h24a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H12l-6 5v-5H4a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z" fill="#F2645A" />
      <circle cx="9" cy="12" r="2" fill="#fff" />
      <circle cx="16" cy="12" r="2" fill="#fff" />
      <circle cx="23" cy="12" r="2" fill="#fff" />
      {/* teal bubble */}
      <path d="M20 14h24a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4h-6v6l-7-6H20a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" fill="#2F8F86" />
      <rect x="23" y="20" width="18" height="3" rx="1.5" fill="#fff" />
      <rect x="23" y="26" width="12" height="3" rx="1.5" fill="#fff" />
    </svg>
  );
}
