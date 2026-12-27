import { COVER_GRID } from "@/features/catalog/cover-grid";
import { AppHeader } from "@/features/navigation/app-header";
import { cn } from "@/lib/utils";

interface CatalogPageSkeletonProps {
  title: string;
}

/**
 * Route-level loading UI for the catalog and wishlist pages (their
 * loading.tsx files). Mirrors the real page's header and grid so content
 * doesn't jump when the server render arrives.
 */
export function CatalogPageSkeleton({ title }: CatalogPageSkeletonProps) {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-10 pt-4 sm:pt-10 sm:px-6 lg:px-8 xl:max-w-[96rem]">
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
        className={cn(COVER_GRID, "xl:ml-[14.5rem] xl:mr-[27rem]")}
      >
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="aspect-[2/3] rounded-lg bg-surface-raised motion-safe:animate-pulse" />
        ))}
      </div>
    </main>
  );
}
