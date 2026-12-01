import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import Link from "next/link";
import { Bubbles } from "@/components/Logo";
import { NavLinks } from "@/components/NavLinks";
import { SOURCE_SHORT, SOURCE_URL } from "@/lib/source";
import "./globals.css";

// next/font downloads Nunito at build time and serves it from our own site,
// so the browser never contacts Google.
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Hello Circle In",
  description: "Find a free English conversation club in Toronto that you can join this week.",
};

// No `viewport` export: Next.js's default (width=device-width, initial-scale=1)
// keeps browser zoom available, as Req 6.4 asks.

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-chip">
          {/* Fixed 60px height on a phone, so the full-screen map can start just below it (top-[61px] with the border). */}
          <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-2 px-4 lg:h-auto lg:px-8 lg:py-3">
            <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 rounded-full">
              <Bubbles className="h-6 w-8 shrink-0 lg:h-9 lg:w-11" />
              <span className="text-base font-extrabold whitespace-nowrap sm:text-lg lg:text-2xl">Hello Circle In</span>
            </Link>
            <NavLinks />
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-chip">
          <p className="mx-auto max-w-7xl px-4 py-6 text-sm text-ink-soft lg:px-8">
            Club information comes from the{" "}
            <a href={SOURCE_URL} className="font-bold text-ink underline underline-offset-2" target="_blank" rel="noopener noreferrer">
              {SOURCE_SHORT}
            </a>
            . Schedules may have changed since December 2025. Confirm with the organization.
          </p>
        </footer>
      </body>
    </html>
  );
}
