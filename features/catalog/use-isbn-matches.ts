import { useEffect, useState } from "react";
import { loadIsbnMatches } from "@/features/catalog/entry-requests";
import { isIsbn } from "@/lib/isbn";
import { useDebouncedValue } from "@/lib/use-debounced-value";

interface Answer {
  isbn: string;
  // Null when they couldn't be loaded.
  titles: string[] | null;
}

/** The other books that have this ISBN, looked up once typing pauses. Null until they're known. */
export function useIsbnMatches(entryId: string, typed: string): Answer | null {
  const isbn = typed.trim();
  const settled = useDebouncedValue(isbn, 400);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!isIsbn(settled)) return;
    const controller = new AbortController();

    async function load() {
      const result = await loadIsbnMatches(entryId, settled, controller.signal);
      if (controller.signal.aborted) return;
      setAnswer({ isbn: settled, titles: result.error === undefined ? result.titles : null });
    }

    void load();
    return () => controller.abort();
  }, [entryId, settled]);

  return answer?.isbn === isbn ? answer : null;
}
