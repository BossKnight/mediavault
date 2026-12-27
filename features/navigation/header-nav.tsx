"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/vault", label: "Vault" },
  { href: "/wishlist", label: "Wishlist" },
  // In the menu on phones.
  { href: "/changelog", label: "What’s new", prefetch: false, className: "hidden sm:block" },
];

export interface HeaderNavProps {
  // The list to mark as current on a page that belongs to one, such as an item's.
  section?: "/vault" | "/wishlist";
}

/** Links to the main pages, with the one on screen marked. */
export function HeaderNav({ section }: HeaderNavProps) {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      {NAV_LINKS.map((link) => {
        const isThisPage = pathname === link.href;
        const active = isThisPage || section === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            // Next prefetches a visible Link's RSC payload by default;
            // skip that for the link to the page already on screen; its
            // data is already loaded, so prefetching it again is a
            // wasted request (and a repeat of the page's DB queries)
            // that fires on every Vault/Wishlist visit.
            prefetch={isThisPage ? false : link.prefetch}
            aria-current={isThisPage ? "page" : active ? "true" : undefined}
            className={cn(
              link.className,
              "focus-ring rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
              active
                ? "bg-accent-muted text-accent-muted-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
