import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { itemHref } from "@/lib/catalog-params";
import { rememberListOrigin } from "@/lib/list-return";
import { useMediaQuery } from "@/lib/use-media-query";
import type { useCatalogList } from "@/features/catalog/use-catalog-list";
import type { CatalogEntry, MediaType, OwnershipStatus } from "@/types/media";

// Tailwind's `xl`, where the details pane fits beside the list.
const PANE_QUERY = "(min-width: 1280px)";

/** Opens entries in the details pane where there's room for it, and on their own page elsewhere. */
export function useEntrySelection(ownership: OwnershipStatus, list: ReturnType<typeof useCatalogList>) {
  const router = useRouter();
  const showsPane = useMediaQuery(PANE_QUERY);
  const paneRef = useRef<HTMLElement>(null);
  const hasUnsavedEdits = useRef(false);
  const paneEntry = showsPane ? list.shownEntry : null;

  const handleUnsavedChange = useCallback((unsaved: boolean) => {
    hasUnsavedEdits.current = unsaved;
  }, []);

  const canLeavePane = () => !hasUnsavedEdits.current || window.confirm("Discard your unsaved changes?");

  function openEntry(entry: CatalogEntry) {
    if (!showsPane) {
      rememberListOrigin(ownership);
      router.push(itemHref(entry.id));
      return;
    }
    if (entry.id !== paneEntry?.id) {
      if (!canLeavePane()) return;
      list.setSelectedEntry(entry);
    }
    // From the keyboard, the pane is otherwise a whole list of Tab stops away.
    if (document.activeElement?.matches(":focus-visible")) paneRef.current?.focus();
  }

  function changeSection(section: MediaType) {
    if (section === list.filters.applied.mediaType || !canLeavePane()) return;
    list.setSelectedEntry(null);
    list.filters.setMediaType(section);
  }

  return { paneRef, paneEntry, openEntry, changeSection, handleUnsavedChange };
}
