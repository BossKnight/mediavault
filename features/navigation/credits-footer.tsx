import type { ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

function CreditLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="focus-ring rounded font-medium underline underline-offset-2 transition-colors hover:text-foreground"
    >
      {children}
    </a>
  );
}

/**
 * Credits for the services that supply titles, covers and barcodes. TMDB
 * requires its logo and the exact notice below; RAWG requires a link on
 * every page that shows its data, and IMDb requires its notice below, so every page listing titles needs this.
 */
export function CreditsFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "mx-auto max-w-6xl px-4 pb-10 text-xs leading-relaxed text-muted-foreground sm:px-6 lg:px-8",
        className,
      )}
    >
      <h2 className="border-t border-border/40 pt-6 font-semibold text-foreground">Credits</h2>
      <div className="mt-3 flex items-start gap-3">
        <a href="https://www.themoviedb.org" className="focus-ring shrink-0 rounded">
          <Image src="/tmdb-logo.svg" alt="TMDB" width={24} height={24} />
        </a>
        <p>
          Movie and TV data and images from{" "}
          <CreditLink href="https://www.themoviedb.org">TMDB</CreditLink>. This product uses the TMDB
          API but is not endorsed or certified by TMDB.
        </p>
      </div>
      <p className="mt-3">
        Game data and images from <CreditLink href="https://rawg.io">RAWG</CreditLink>,{" "}
        <CreditLink href="https://www.igdb.com">IGDB</CreditLink> and{" "}
        <CreditLink href="https://gamesdb.launchbox-app.com">LaunchBox Games Database</CreditLink>. Book data and covers from <CreditLink href="https://openlibrary.org">Open Library</CreditLink> and{" "}
        <CreditLink href="https://books.google.com">Google Books</CreditLink>. Comic and manga data and covers from{" "}
        <CreditLink href="https://versedb.com">VerseDB</CreditLink>. Barcode lookups by{" "}
        <CreditLink href="https://www.upcitemdb.com">UPCitemdb</CreditLink>.
      </p>
      <p className="mt-3">
        Ratings, cast and crew: information courtesy of{" "}
        <CreditLink href="https://www.imdb.com">IMDb</CreditLink>. Used with permission.
      </p>
    </footer>
  );
}
