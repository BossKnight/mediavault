"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { ThemeToggle } from "@/features/navigation/theme-toggle";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/vault", label: "Vault" },
  { href: "/wishlist", label: "Wishlist" },
];

/** Shared top bar for every signed-in page: logo, section nav, sign out. */
export function AppHeader() {
  const pathname = usePathname();

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          <Logo className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-tight text-foreground">MediaVault</span>
        </div>
        <nav className="flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                // Next prefetches a visible Link's RSC payload by default;
                // skip that for the link to the page already on screen; its
                // data is already loaded, so prefetching it again is a
                // wasted request (and a repeat of the page's DB queries)
                // that fires on every Vault/Wishlist visit.
                prefetch={active ? false : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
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
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <SignOutButton />
      </div>
    </div>
  );
}
