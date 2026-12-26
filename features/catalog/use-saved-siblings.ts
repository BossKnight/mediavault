import { useRef, useState } from "react";
import type { EntrySiblings } from "@/features/catalog/entry-edit-dialog";
import { fetchCatalogPage } from "@/features/catalog/entry-requests";
import { readSavedList, savePages } from "@/lib/list-return";

/** The list behind an entry's own page, which the list keeps for "Back". */
export function useSavedSiblings(): EntrySiblings | undefined {
  const [list, setList] = useState(readSavedList);
  const isLoading = useRef(false);

  async function loadMore() {
    // Read again: saving an entry changes the kept list, not this copy of it.
    const saved = readSavedList();
    if (!saved?.pages.nextCursor || isLoading.current) return;
    isLoading.current = true;
    try {
      const params = new URLSearchParams(saved.key);
      params.set("cursor", saved.pages.nextCursor);
      const page = await fetchCatalogPage(params);
      const pages = { entries: [...saved.pages.entries, ...page.entries], nextCursor: page.nextCursor };
      savePages(saved.key, pages);
      setList({ key: saved.key, pages });
    } catch {
      // "Next" just stays unavailable at the end of what's loaded, and stepping again retries.
    } finally {
      isLoading.current = false;
    }
  }

  return list ? { entries: list.pages.entries, loadMore: () => void loadMore() } : undefined;
}
