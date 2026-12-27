import { Button } from "@/components/ui/button";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import { useNearViewport } from "@/lib/use-near-viewport";

/**
 * Loads the next page as the end of the list comes near. The button is for
 * trying again after an error, and for anyone who gets there first.
 */
export function LoadMore({ pages }: { pages: ReturnType<typeof useCatalogPages> }) {
  const { loadingMore, loadMoreError, canLoadMore, loadMore } = pages;
  const endRef = useNearViewport<HTMLDivElement>(canLoadMore && !loadMoreError, loadMore);

  return (
    <div ref={endRef} className="flex flex-col items-center gap-2">
      {loadMoreError && (
        <p role="alert" className="text-sm text-danger">
          {loadMoreError}
        </p>
      )}
      <Button variant="secondary" onClick={() => void loadMore()} disabled={!canLoadMore}>
        {loadingMore ? "Loading..." : loadMoreError ? "Try again" : "Load more"}
      </Button>
    </div>
  );
}
