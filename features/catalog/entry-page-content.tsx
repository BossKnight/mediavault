"use client";

import { type MouseEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EntryDetail } from "@/features/catalog/entry-detail";
import { useSavedSiblings } from "@/features/catalog/use-saved-siblings";
import { LIST_NAMES } from "@/lib/added-notice";
import { itemHref, sectionHref } from "@/lib/catalog-params";
import { markListsOutdated, readListOrigin, updateSavedEntry } from "@/lib/list-return";
import type { CatalogEntry } from "@/types/media";

interface EntryPageContentProps {
  initialEntry: CatalogEntry;
  startsInEdit?: boolean;
}

/** An entry's own page: its details, with a way back to the list it was opened from. */
export function EntryPageContent({ initialEntry, startsInEdit = false }: EntryPageContentProps) {
  const router = useRouter();
  const [entry, setEntry] = useState(initialEntry);
  // Read once, so the link back stays the same when an edit moves the entry to the other list.
  const [openedFrom] = useState(readListOrigin);
  const [backTo] = useState(openedFrom ?? initialEntry.ownership);
  const siblings = useSavedSiblings();
  const [message, setMessage] = useState<string | null>(null);
  const listHref = sectionHref(backTo, entry.mediaItem.mediaType);

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey;
    if (!openedFrom || opensElsewhere) return;
    // Returns to the same search and scroll position, unlike the plain link.
    event.preventDefault();
    router.back();
  }

  function showEntry(shown: CatalogEntry) {
    setEntry(shown);
    router.replace(itemHref(shown.id));
  }

  function handleUpdated(updated: CatalogEntry) {
    const moved = updated.ownership !== entry.ownership;
    setMessage(moved ? `Moved to your ${LIST_NAMES[updated.ownership]}.` : null);
    updateSavedEntry(updated);
    setEntry(updated);
    markListsOutdated();
  }

  function handleDeleted() {
    markListsOutdated();
    router.replace(listHref);
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={listHref}
        onClick={goBack}
        className="focus-ring inline-flex min-h-10 items-center self-start rounded text-sm font-medium text-accent hover:text-accent-hover"
      >
        <span aria-hidden="true">←&nbsp;</span>Back to {LIST_NAMES[backTo]}
      </Link>
      <p role="status" className="text-sm text-success-muted-foreground empty:hidden">
        {message}
      </p>
      <div data-below-top-section>
        <EntryDetail
          key={entry.id}
          entry={entry}
          headingLevel="h1"
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
          siblings={siblings}
          onShowEntry={showEntry}
          startsInEdit={startsInEdit && entry.id === initialEntry.id}
          focusEditButton={entry.id !== initialEntry.id}
        />
      </div>
    </div>
  );
}
