import { useEffect, useState } from "react";
import { fetchLetterStarts } from "@/features/catalog/entry-requests";

/** Where each letter begins in the list that `listKey` describes, once it's known. */
export function useLetterStarts(listKey: string) {
  const [starts, setStarts] = useState<Map<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      try {
        const letters = await fetchLetterStarts(listKey, request.signal);
        setStarts(new Map(letters.map(({ letter, start }) => [letter, start])));
      } catch {
        if (!request.signal.aborted) setError("Couldn't load the letters. Close this and try again.");
      }
    }
    void load();
    return () => request.abort();
  }, [listKey]);

  return { starts, error };
}
