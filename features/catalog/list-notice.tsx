"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  LIST_NAMES,
  listNoticeMessage,
  type ListNotice,
} from "@/lib/added-notice";
import { sectionHref } from "@/lib/catalog-params";
import { entryMatchesFilters, type ListFilters } from "@/lib/entry-filters";
import { MEDIA_TYPES, MEDIA_TYPE_NOUNS, type MediaType, type OwnershipStatus } from "@/types/media";

interface ListNoticeBarProps {
  notice: ListNotice;
  // The list this page shows.
  list: OwnershipStatus;
  filters: ListFilters & { mediaType: MediaType };
  onSectionChange: (section: MediaType) => void;
  onDismiss: () => void;
  onClearFilters: () => void;
}

/**
 * Confirms adds and moves above a list. Links to the other list when the
 * item went there, offers the right section when an item was added to a
 * different one, and says so when the filters hide an added item.
 */
export function ListNoticeBar({
  notice,
  list,
  filters,
  onSectionChange,
  onDismiss,
  onClearFilters,
}: ListNoticeBarProps) {
  const other: OwnershipStatus = list === "OWNED" ? "WISHLIST" : "OWNED";
  const elsewhere = notice.kind === "added" ? notice.ownership !== list : notice.elsewhere;
  const added = notice.kind === "added" && notice.ownership === list ? notice.entries : [];
  const otherSections = MEDIA_TYPES.filter(
    (type) => type !== filters.mediaType && added.some((entry) => entry.mediaItem.mediaType === type),
  );
  const addedHere = added.filter((entry) => entry.mediaItem.mediaType === filters.mediaType);
  const hidden = addedHere.filter((entry) => !entryMatchesFilters(entry, filters)).length;
  const hiddenNote =
    hidden === 0
      ? null
      : addedHere.length === 1
        ? "Your filters hide it."
        : hidden === addedHere.length
          ? "Your filters hide them."
          : "Your filters hide some of them.";

  const movedTo =
    (notice.kind === "added" ? notice.entries.at(-1)?.mediaItem.mediaType : notice.mediaType) ??
    filters.mediaType;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-accent/40 bg-accent-muted px-4 py-3 text-sm text-accent-muted-foreground">
      <span>
        {listNoticeMessage(notice)}
        {elsewhere && (
          <>
            {" "}
            <Link
              href={sectionHref(other, movedTo)}
              className="focus-ring rounded font-medium underline underline-offset-2"
            >
              View {LIST_NAMES[other]}
            </Link>
          </>
        )}
        {hiddenNote && <> {hiddenNote}</>}
      </span>
      <span className="flex flex-wrap gap-1">
        {otherSections.map((section) => (
          <Button key={section} variant="ghost" size="sm" onClick={() => onSectionChange(section)}>
            View {MEDIA_TYPE_NOUNS[section].many}
          </Button>
        ))}
        {hiddenNote && (
          <Button variant="ghost" size="sm" onClick={onClearFilters}>
            Clear filters
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Dismiss
        </Button>
      </span>
    </div>
  );
}
