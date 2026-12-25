import { useEffect, useRef, useState } from "react";
import { apiErrorMessage } from "@/lib/session-expired";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { MEDIA_TYPES, MEDIA_TYPE_NOUNS, hasPublisher, type MediaType, type UnifiedSearchResult } from "@/types/media";

const TYPING_PAUSE_MS = 300;
// Each search counts against VerseDB's hourly limit, so wait for a longer
// pause than the other providers need.
const VERSEDB_TYPING_PAUSE_MS = 600;

type ResultsCache = Record<string, UnifiedSearchResult[] | null>;

async function searchType(
  type: MediaType,
  query: string,
  signal: AbortSignal,
): Promise<UnifiedSearchResult[]> {
  const response = await fetch(
    `/api/search?q=${encodeURIComponent(query)}&type=${type.toLowerCase()}`,
    { signal },
  );
  if (!response.ok) {
    // Only a used-up search limit has something to add to the usual message.
    const data = response.status === 429 ? await response.json().catch(() => null) : null;
    throw new Error(apiErrorMessage(response, data, "Couldn't load results. Try again."));
  }
  return ((await response.json()) as { results: UnifiedSearchResult[] }).results;
}

interface SearchOutcome {
  searching: boolean;
  noResults: boolean;
  checkingOtherTypes: boolean;
  foundIn: { type: MediaType; count: number }[];
  resultCount: number;
}

/** What a screen reader hears about the search; errors use role="alert" instead. */
function describeSearch(mediaType: MediaType, outcome: SearchOutcome): string {
  const { searching, noResults, checkingOtherTypes, foundIn, resultCount } = outcome;
  if (searching) return "Searching...";
  if (!noResults) {
    if (resultCount === 0) return "";
    return resultCount === 1 ? "1 result" : `${resultCount} results`;
  }
  const nothingHere = `No ${MEDIA_TYPE_NOUNS[mediaType].many} found.`;
  if (checkingOtherTypes) return `${nothingHere} Checking other types...`;
  if (foundIn.length === 0) return "No results in any type.";
  return `${nothingHere} Found in ${foundIn.map(({ type }) => MEDIA_TYPE_NOUNS[type].many).join(", ")}.`;
}

/** Title search for the Add Item dialog, one media type at a time. */
export function useMediaSearch(mediaType: MediaType) {
  // Clearing starts a new round, so the typing pause can't carry the old
  // query over and search for it again.
  const [input, setInput] = useState({ query: "", round: 0 });
  const settledInput = useDebouncedValue(input, hasPublisher(mediaType) ? VERSEDB_TYPING_PAUSE_MS : TYPING_PAUSE_MS);
  // Search results this dialog has fetched, by `${type}:${query}`: switching
  // tabs back and forth, or to a type the "Found in" hint already searched,
  // doesn't search again. `null`: that type couldn't be searched when
  // checking other types; it's searched again if the user switches to it.
  const [resultsCache, setResultsCache] = useState<ResultsCache>({});
  // Mirrors resultsCache for the search effect, which reads it without
  // re-running every time an entry lands.
  const resultsCacheRef = useRef<ResultsCache>({});
  const [searchFailure, setSearchFailure] = useState<{ key: string; message: string } | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const trimmedQuery = settledInput.round === input.round ? settledInput.query.trim() : "";
  const resultsKey = `${mediaType}:${trimmedQuery}`;
  // Identifies one attempt at that search; retryToken makes a retry (or a
  // reopened dialog) a new attempt.
  const searchKey = `${resultsKey}:${retryToken}`;

  useEffect(() => {
    if (!trimmedQuery) return;
    const controller = new AbortController();

    function remember(key: string, results: UnifiedSearchResult[] | null) {
      resultsCacheRef.current = { ...resultsCacheRef.current, [key]: results };
      setResultsCache(resultsCacheRef.current);
    }

    async function run() {
      let here = resultsCacheRef.current[resultsKey];
      if (!here) {
        try {
          here = await searchType(mediaType, trimmedQuery, controller.signal);
          remember(resultsKey, here);
        } catch (error) {
          if (controller.signal.aborted) return;
          setSearchFailure({ key: searchKey, message: (error as Error).message });
          return;
        }
      }
      if (here.length > 0) return;

      // Nothing of this type: look in the others, so a game searched for
      // on the Movie tab points the user at the Game tab instead of a dead
      // end. Only on an empty result, and each type only once per query.
      await Promise.all(
        MEDIA_TYPES.filter((type) => type !== mediaType).map(async (type) => {
          const key = `${type}:${trimmedQuery}`;
          if (key in resultsCacheRef.current) return;
          try {
            remember(key, await searchType(type, trimmedQuery, controller.signal));
          } catch {
            if (!controller.signal.aborted) remember(key, null);
          }
        }),
      );
    }

    void run();
    return () => controller.abort();
    // searchKey includes retryToken, which has no value of its own; bumping it
    // re-runs this effect to replay the same search after a failure or reset.
  }, [trimmedQuery, mediaType, resultsKey, searchKey]);

  const cachedHere = trimmedQuery ? resultsCache[resultsKey] : undefined;
  const visibleResults = cachedHere ?? [];
  const searchError =
    trimmedQuery && !cachedHere && searchFailure?.key === searchKey ? searchFailure.message : null;
  const searching = Boolean(trimmedQuery) && !cachedHere && !searchError;
  const noResults = Boolean(cachedHere) && visibleResults.length === 0;
  const otherTypes = MEDIA_TYPES.filter((type) => type !== mediaType).map((type) => ({
    type,
    results: resultsCache[`${type}:${trimmedQuery}`],
  }));
  const checkingOtherTypes = noResults && otherTypes.some(({ results }) => results === undefined);
  const foundIn = otherTypes.flatMap(({ type, results }) =>
    results?.length ? [{ type, count: results.length }] : [],
  );

  function retry() {
    setRetryToken((token) => token + 1);
  }

  function setQuery(query: string) {
    setInput(({ round }) => ({ query, round }));
  }

  /** Empties the search at once, keeping fetched results in case it's typed again. */
  function clearQuery() {
    setInput(({ round }) => ({ query: "", round: round + 1 }));
  }

  /** Forgets everything, so reopening the dialog searches afresh. */
  function reset() {
    clearQuery();
    resultsCacheRef.current = {};
    setResultsCache({});
    setSearchFailure(null);
    retry();
  }

  const outcome = { searching, noResults, checkingOtherTypes, foundIn, resultCount: visibleResults.length };
  return {
    ...outcome,
    query: input.query,
    setQuery,
    clearQuery,
    trimmedQuery,
    visibleResults,
    searchError,
    statusMessage: describeSearch(mediaType, outcome),
    retry,
    reset,
  };
}
