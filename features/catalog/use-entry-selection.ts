import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { editHref, itemHref } from "@/lib/catalog-params";
import { rememberListOrigin } from "@/lib/list-return";
import { useIsDesktop, useMediaQuery } from "@/lib/use-media-query";
import type { useCatalogList } from "@/features/catalog/use-catalog-list";
import type { CatalogEntry, MediaType, OwnershipStatus } from "@/types/media";

// Tailwind's `xl`, where the details pane fits beside the list.
const PANE_QUERY = "(min-width: 1280px)";

/** Where details show: beside the list, sliding over it, or on a page of their own. */
export type DetailsDisplay = "pane" | "drawer" | "page";

/** Opens entries in a side panel on the web, and on their own page on phones. */
export function useEntrySelection(
  ownership: OwnershipStatus,
  list: ReturnType<typeof useCatalogList>,
  // A wide table leaves no room for a pane.
  isListWide: boolean,
) {
  const router = useRouter();
  const hasRoomForPane = useMediaQuery(PANE_QUERY) && !isListWide;
  const isDesktop = useIsDesktop();
  const display: DetailsDisplay = hasRoomForPane ? "pane" : isDesktop ? "drawer" : "page";
  const paneRef = useRef<HTMLElement>(null);
  const [editedId, setEditedId] = useState<string | null>(null);
  // The entry to open in Edit. The count tells apart presses on the same one.
  const [editRequest, setEditRequest] = useState({ id: "", count: 0 });
  const hasUnsavedEdits = useRef(false);
  // The drawer covers the list, so it waits for a title to be picked.
  const paneEntry = { pane: list.shownEntry, drawer: list.selectedEntry, page: null }[display];

  const handleUnsavedChange = useCallback((unsaved: boolean) => {
    hasUnsavedEdits.current = unsaved;
  }, []);

  const canLeavePane = () => !hasUnsavedEdits.current || window.confirm("Discard your unsaved changes?");

  function openPage(href: string) {
    rememberListOrigin(ownership);
    list.pages.saveForReturn();
    router.push(href);
  }

  function openEntry(entry: CatalogEntry) {
    if (display === "page") {
      openPage(itemHref(entry.id));
      return;
    }
    if (entry.id !== paneEntry?.id) {
      if (!canLeavePane()) return;
      list.setSelectedEntry(entry);
      setEditedId(null);
      setEditRequest(({ count }) => ({ id: "", count }));
    }
    // From the keyboard, the pane is otherwise a whole list of Tab stops away.
    if (document.activeElement?.matches(":focus-visible")) paneRef.current?.focus();
  }

  /** Opens an entry straight in Edit. */
  function editEntry(entry: CatalogEntry) {
    if (display === "page") {
      openPage(editHref(entry.id));
      return;
    }
    if (!canLeavePane()) return;
    list.setSelectedEntry(entry);
    setEditedId(null);
    setEditRequest(({ count }) => ({ id: entry.id, count: count + 1 }));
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
    if (!canLeavePane()) return;
    list.setSelectedEntry(null);
    setEditRequest(({ count }) => ({ id: "", count }));
  }

  return {
    display,
    editedId,
    editRequest,
    paneRef,
    paneEntry,
    openEntry,
    editEntry,
    showEdited,
    closeDrawer,
    changeSection,
    handleUnsavedChange,
  };
}
