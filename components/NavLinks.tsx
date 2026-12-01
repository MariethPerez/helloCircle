"use client";
// "use client" = this component runs in the browser, because it needs to
// know the current URL (usePathname) to highlight the active page.
import Link from "next/link";
import { usePathname } from "next/navigation";

const pill = "inline-flex min-h-11 items-center rounded-full px-3 font-bold lg:px-5";

export function NavLinks() {
  const pathname = usePathname();
  const onFind = pathname === "/" || pathname.startsWith("/club/");
  const onAsk = pathname === "/ask";

  return (
    <nav aria-label="Main">
      <ul className="flex shrink-0 items-center gap-1">
        <li>
          <Link
            href="/"
            aria-current={onFind ? "page" : undefined}
            className={`${pill} ${onFind ? "bg-coral-tint text-ink" : "text-ink hover:bg-chip"}`}
          >
            Find
          </Link>
        </li>
        <li>
          <Link
            href="/ask"
            aria-current={onAsk ? "page" : undefined}
            className={`${pill} ${onAsk ? "bg-coral-tint text-ink" : "text-ink hover:bg-chip"}`}
          >
            Ask
          </Link>
        </li>
      </ul>
    </nav>
  );
}
