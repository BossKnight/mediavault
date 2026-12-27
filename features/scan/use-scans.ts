import { useState } from "react";
import { ImportStoppedError, saveTitle } from "@/features/import/import-requests";
import { SAVES_AT_ONCE, groupByTitle } from "@/features/import/use-import";
import { type ScanItem, chooseTitle, toScanItem } from "@/features/scan/scan-item";
import { removeScan, saveScan } from "@/features/scan/scan-requests";
import { useScanLookups } from "@/features/scan/use-scan-lookups";
import { markListsOutdated } from "@/lib/list-return";
import { runPool } from "@/lib/run-pool";
import type { MediaType, UnifiedSearchResult } from "@/types/media";
import type { Scan } from "@/types/scan";

/** The user's saved scans: saving new ones, looking them up, and adding their titles to the vault. */
export function useScans(initialScans: Scan[]) {
  const [items, setItems] = useState<ScanItem[]>(() => initialScans.map(toScanItem));
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  function update(ids: string[], changes: Partial<ScanItem>) {
    setItems((current) => current.map((item) => (ids.includes(item.scan.id) ? { ...item, ...changes } : item)));
  }

  const lookups = useScanLookups({
    items,
    onFound: (scan) => update([scan.id], toScanItem(scan)),
    onFailed: (id, error) => update([id], { error }),
  });

  async function save(scan: { code: string; mediaType: MediaType; format: string | null }) {
    const saved = await saveScan(scan);
    if ("ownedCopies" in saved) return saved;
    setItems((current) =>
      current.some((item) => item.scan.id === saved.scan.id) ? current : [...current, toScanItem(saved.scan)],
    );
    return saved;
  }

  async function remove(id: string) {
    try {
      await removeScan(id);
      setItems((current) => current.filter((item) => item.scan.id !== id));
    } catch (error) {
      update([id], { error: (error as Error).message });
    }
  }

  async function addGroup(result: UnifiedSearchResult, group: ScanItem[]) {
    const ids = group.map(({ scan }) => scan.id);
    try {
      const outcome = await saveTitle(result, group.flatMap(({ row }) => row.copies));
      markListsOutdated();
      // Last, so a title that couldn't be saved keeps its scans. Saving one twice changes nothing.
      await Promise.all(ids.map(removeScan));
      update(ids, { status: "saved", outcome, error: null });
    } catch (error) {
      if (error instanceof ImportStoppedError) throw error;
      update(ids, { error: (error as Error).message });
    }
  }

  async function addReady() {
    setIsAdding(true);
    setAddError(null);
    try {
      await runPool(groupByTitle(items), SAVES_AT_ONCE, ({ result, items: group }) => addGroup(result, group));
    } catch (error) {
      setAddError((error as Error).message);
    } finally {
      setIsAdding(false);
    }
  }

  function retryLookups() {
    setItems((current) => current.map((item) => (item.status === "waiting" ? { ...item, error: null } : item)));
    lookups.resume();
  }

  return {
    items,
    isAdding,
    addError,
    notices: lookups.notices,
    stopMessage: lookups.stopMessage,
    save,
    isPending: (id: string) => items.some((item) => item.scan.id === id && item.status !== "saved"),
    remove,
    choose: (id: string, result: UnifiedSearchResult, volumes?: number[]) =>
      setItems((current) =>
        current.map((item) => (item.scan.id === id ? chooseTitle(item, result, volumes) : item)),
      ),
    addReady,
    retryLookups,
  };
}
