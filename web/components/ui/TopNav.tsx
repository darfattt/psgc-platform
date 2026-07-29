"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Cross-module chrome (resolves the map's nav fog item): one slim utility bar.
 * Wordmark → architecture hub; module links with the DESIGN.md 2px ink underline on active.
 */
const LINKS = [
  { href: "/platform", label: "Matchday" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/cv", label: "CV Modelling" },
];

export function TopNav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 bg-canvas bar-hairline">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center gap-6">
        <Link href="/" className="font-semibold tracking-tight text-[17px] uppercase">
          PSGC<span className="text-mute font-medium"> Platform</span>
        </Link>
        <nav className="flex items-center gap-4 sm:gap-6 text-[15px] font-medium">
          {LINKS.map((l) => {
            const active = path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`py-4 border-b-2 -mb-px transition-colors ${
                  active ? "border-ink text-ink" : "border-transparent text-mute hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <span className="ml-auto hidden sm:inline text-xs text-stone">
          prototype · simulated data
        </span>
      </div>
    </header>
  );
}
