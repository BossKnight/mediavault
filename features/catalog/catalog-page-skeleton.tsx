import { COVER_GRID } from "@/features/catalog/cover-grid";
import { COLUMNS_WITH_DETAILS, COLUMNS_WITHOUT_DETAILS, VAULT_WIDTH } from "@/features/catalog/vault-layout";
import { AppHeader } from "@/features/navigation/app-header";
import { cn } from "@/lib/utils";
import type { CatalogLayout } from "@/types/media";

interface CatalogPageSkeletonProps {
  title: string;
  // The layout the page will open in.
  layout: CatalogLayout;
  detailsHidden: boolean;
}

/**
 * Route-level loading UI for the catalog and wishlist pages (their
 * loading.tsx files). Mirrors the real page's header and layout so content
 * doesn't jump when the server render arrives.
 */
export function CatalogPageSkeleton({ title, layout, detailsHidden }: CatalogPageSkeletonProps) {
  return (
    <main className={cn("mx-auto px-4 pb-10 pt-4 sm:pt-10 sm:px-6 lg:px-8", VAULT_WIDTH)}>
      <AppHeader />

      <div className="mb-4 sm:mb-8">
        <h1 className="text-xl font-semibold sm:text-2xl text-foreground">{title}</h1>
        <div className="mt-2 hidden h-4 w-64 max-w-full rounded bg-surface-raised motion-safe:animate-pulse sm:block" />
      </div>

      <p role="status" className="sr-only">
        Loading {title.toLowerCase()}...
      </p>
      <div
        aria-hidden
        data-pane={!detailsHidden || undefined}
        className={cn("group/vault xl:grid xl:gap-x-6", detailsHidden ? COLUMNS_WITHOUT_DETAILS : COLUMNS_WITH_DETAILS)}
      >
        <div className="xl:col-start-2">{layout === "list" ? <RowBlanks /> : <CoverBlanks />}</div>
      </div>
    </main>
  );
}

function CoverBlanks() {
  return (
    <div className={COVER_GRID}>
      {Array.from({ length: 12 }, (_, index) => (
        <div key={index} className="aspect-[2/3] rounded-lg bg-surface-raised motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

function RowBlanks() {
  return (
    <div className="divide-y divide-border/40 overflow-hidden rounded-card border border-border bg-surface">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-4 py-2 motion-safe:animate-pulse">
          <div className="h-[60px] w-10 rounded bg-surface-raised" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-1/2 rounded bg-surface-raised" />
            <div className="h-3 w-1/3 rounded bg-surface-raised" />
          </div>
        </div>
      ))}
    </div>
  );
}
