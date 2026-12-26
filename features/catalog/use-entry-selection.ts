import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { itemHref } from "@/lib/catalog-params";
import { rememberListOrigin } from "@/lib/list-return";
import { useIsDesktop, useMediaQuery } from "@/lib/use-media-query";
import type { useCatalogList } from "@/features/catalog/use-catalog-list";
import type { CatalogEntry, MediaType, OwnershipStatus } from "@/types/media";

// Tailwind's `xl`, where the details pane fits beside the list.
const PANE_QUERY = "(min-width: 1280px)";

/** Where details show: beside the list, sliding over it, or on a page of their own. */
export type DetailsDisplay = "pane" | "drawer" | "page";

/** Opens entries in a side panel on the web, and on their own page on phones. */
export function useEntrySelection(ownership: OwnershipStatus, list: ReturnType<typeof useCatalogList>) {
  const router = useRouter();
  const hasRoomForPane = useMediaQuery(PANE_QUERY);
  const isDesktop = useIsDesktop();
  const display: DetailsDisplay = hasRoomForPane ? "pane" : isDesktop ? "drawer" : "page";
  const paneRef = useRef<HTMLElement>(null);
  const [editedId, setEditedId] = useState<string | null>(null);
  const hasUnsavedEdits = useRef(false);
  // The drawer covers the list, so it waits for a title to be picked.
  const paneEntry = { pane: list.shownEntry, drawer: list.selectedEntry, page: null }[display];

  const handleUnsavedChange = useCallback((unsaved: boolean) => {
    hasUnsavedEdits.current = unsaved;
  }, []);

  const canLeavePane = () => !hasUnsavedEdits.current || window.confirm("Discard your unsaved changes?");

  function openEntry(entry: CatalogEntry) {
    if (display === "page") {
      rememberListOrigin(ownership);
      list.pages.saveForReturn();
      router.push(itemHref(entry.id));
      return;
    }
    if (entry.id !== paneEntry?.id) {
      if (!canLeavePane()) return;
      list.setSelectedEntry(entry);
      setEditedId(null);
    }
    // From the keyboard, the pane is otherwise a whole list of Tab stops away.
    if (document.activeElement?.matches(":focus-visible")) paneRef.current?.focus();
  }

  /** Shows the entry that editing ended on. */
  function showEdited(entry: CatalogEntry) {
    list.setSelectedEntry(entry);
    setEditedId(entry.id);
  }

  function changeSection(section: MediaType) {
    if (section === list.filters.applied.mediaType || !canLeavePane()) return;
    list.setSelectedEntry(null);
    list.filters.setMediaType(section);
  }

  function closeDrawer() {
    if (canLeavePane()) list.setSelectedEntry(null);
  }

  return { display, editedId, paneRef, paneEntry, openEntry, showEdited, closeDrawer, changeSection, handleUnsavedChange };
}
