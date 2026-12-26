import { useEffect, useState } from "react";
import { loadSortNeighbors } from "@/features/catalog/entry-requests";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { SortNeighbors } from "@/types/media";

interface Answer {
  sortTitle: string;
  // Null when they couldn't be loaded.
  neighbors: SortNeighbors | null;
}

/** The titles an entry would land between, looked up once typing pauses. Null until they're known. */
export function useSortNeighbors(entryId: string, sortTitle: string): Answer | null {
  const wanted = sortTitle.trim();
  const settled = useDebouncedValue(wanted, 400);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!settled) return;
    const controller = new AbortController();

    async function load() {
      const result = await loadSortNeighbors(entryId, settled, controller.signal);
      if (controller.signal.aborted) return;
      setAnswer({ sortTitle: settled, neighbors: result.error === undefined ? result.neighbors : null });
    }

    void load();
    return () => controller.abort();
  }, [entryId, settled]);

  return answer?.sortTitle === wanted ? answer : null;
}
