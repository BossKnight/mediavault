import { useEffect, useRef, useState } from "react";
import { resultKey } from "@/features/catalog/search-result";
import { ImportStoppedError, saveTitle, searchTitles, type SaveOutcome } from "@/features/import/import-requests";
import { matchTitle } from "@/lib/import/match-title";
import type { ImportRow } from "@/lib/import/parse-list";
import { markListsOutdated } from "@/lib/list-return";
import { runPool } from "@/lib/run-pool";
import type { UnifiedSearchResult } from "@/types/media";

const SEARCHES_AT_ONCE = 4;
export const SAVES_AT_ONCE = 3;

export type ImportItemStatus = "waiting" | "ready" | "check" | "missing" | "skipped" | "saved";

export interface ImportItem {
  row: ImportRow;
  status: ImportItemStatus;
  // The title it will be added as, once there is one.
  result: UnifiedSearchResult | null;
  // What the search found, to choose another from.
  results: UnifiedSearchResult[];
  outcome: SaveOutcome | null;
  error: string | null;
}

export type ImportActivity = "matching" | "saving" | null;

const newItem = (row: ImportRow): ImportItem => ({
  row,
  status: "waiting",
  result: null,
  results: [],
  outcome: null,
  error: null,
});

async function findMatch(row: ImportRow): Promise<Partial<ImportItem>> {
  try {
    const results = await searchTitles(row.title, row.mediaType);
    const match = matchTitle(row, results);
    if (!match) return { status: "missing", results };
    return { status: match.isCertain ? "ready" : "check", result: match.result, results };
  } catch (error) {
    if (error instanceof ImportStoppedError) throw error;
    return { status: "missing", error: (error as Error).message };
  }
}

/** The items ready to save. Rows for the same title, such as its DVD and its Blu-Ray, are saved as one entry. */
export function groupByTitle<Item extends ImportItem>(items: Item[]): { result: UnifiedSearchResult; items: Item[] }[] {
  const groups = new Map<string, { result: UnifiedSearchResult; items: Item[] }>();
  for (const item of items) {
    if (item.status !== "ready" || !item.result) continue;
    const group = groups.get(resultKey(item.result)) ?? { result: item.result, items: [] };
    group.items.push(item);
    groups.set(resultKey(item.result), group);
  }
  return [...groups.values()];
}

/** An import from a parsed list to the vault: finds each title, then saves the ones that are settled. */
export function useImport() {
  const [items, setItems] = useState<ImportItem[]>([]);
  const [activity, setActivity] = useState<ImportActivity>(null);
  const [stopMessage, setStopMessage] = useState<string | null>(null);
  const isLeaving = useRef(false);

  const isUnfinished = activity !== null || items.some(({ status }) => !["saved", "skipped"].includes(status));
  useEffect(() => {
    if (!isUnfinished) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isUnfinished]);

  useEffect(() => {
    // In development, React runs the cleanup below once right after mounting, so this undoes it.
    isLeaving.current = false;
    return () => {
      isLeaving.current = true;
    };
  }, []);

  function update(lines: number[], changes: Partial<ImportItem>) {
    setItems((current) => current.map((item) => (lines.includes(item.row.line) ? { ...item, ...changes } : item)));
  }

  async function run<Work>(name: ImportActivity, work: Work[], limit: number, step: (item: Work) => Promise<void>) {
    setActivity(name);
    setStopMessage(null);
    try {
      await runPool(work, limit, async (item) => {
        if (!isLeaving.current) await step(item);
      });
    } catch (error) {
      setStopMessage((error as Error).message);
    } finally {
      setActivity(null);
    }
  }

  const findTitles = (waiting: ImportItem[]) =>
    run("matching", waiting, SEARCHES_AT_ONCE, async ({ row }) => update([row.line], await findMatch(row)));

  function start(rows: ImportRow[]) {
    const started = rows.map(newItem);
    setItems(started);
    void findTitles(started);
  }

  function saveReady() {
    return run("saving", groupByTitle(items), SAVES_AT_ONCE, async ({ result, items: group }) => {
      const lines = group.map(({ row }) => row.line);
      try {
        const outcome = await saveTitle(result, group.flatMap(({ row }) => row.copies));
        markListsOutdated();
        update(lines, { status: "saved", outcome, error: null });
      } catch (error) {
        if (error instanceof ImportStoppedError) throw error;
        update(lines, { error: (error as Error).message });
      }
    });
  }

  return {
    items,
    activity,
    stopMessage,
    start,
    continueMatching: () => findTitles(items.filter(({ status }) => status === "waiting")),
    choose: (line: number, result: UnifiedSearchResult) => update([line], { status: "ready", result, error: null }),
    skip: (line: number) => update([line], { status: "skipped" }),
    saveReady,
    reset: () => setItems([]),
  };
}
