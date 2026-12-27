"use client";

import { type ComponentProps, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type AddDraft, clearAddDraft, useAddDraft } from "@/lib/add-draft";

// The dialog pulls in Radix Dialog and the pane its details view, which no
// page needs until the user opens one, or on phones at all. Each is fetched on
// first use, so neither competes with the page's own JavaScript and covers.

const loadAddItemModal = () => import("@/features/catalog/add-item-modal");

function preloadAddItemModal() {
  void loadAddItemModal();
}

const LazyAddItemModal = dynamic(() => loadAddItemModal().then((mod) => mod.AddItemModal), {
  ssr: false,
});

export const LazyDetailsDrawer = dynamic(
  () => import("@/features/catalog/details-drawer").then((mod) => mod.DetailsDrawer),
  { ssr: false },
);

const loadFilterDialog = () => import("@/features/catalog/filter-dialog");

export function preloadFilterDialog() {
  void loadFilterDialog();
}

export const LazyFilterDialog = dynamic(() => loadFilterDialog().then((mod) => mod.FilterDialog), { ssr: false });

const loadLetterDialog = () => import("@/features/catalog/letter-dialog");

export function preloadLetterDialog() {
  void loadLetterDialog();
}

export const LazyLetterDialog = dynamic(() => loadLetterDialog().then((mod) => mod.LetterDialog), { ssr: false });

const LazyAddDraftChip = dynamic(() => import("@/features/catalog/add-draft-chip").then((mod) => mod.AddDraftChip), {
  ssr: false,
});

/** Rare in a full vault, and drawn on the server when a section opens empty. */
export const LazyEmptyState = dynamic(() => import("@/features/catalog/empty-state").then((mod) => mod.EmptyState));

/** Only shows after something changes. */
export const LazyListNoticeBar = dynamic(
  () => import("@/features/catalog/list-notice").then((mod) => mod.ListNoticeBar),
  { ssr: false },
);

/** An entry's details, for the pane beside the list. */
export const LazyEntryDetail = dynamic(
  () => import("@/features/catalog/entry-detail").then((mod) => mod.EntryDetail),
  { ssr: false },
);

type AddItemButtonProps = Pick<
  ComponentProps<typeof LazyAddItemModal>,
  "onAdded" | "onOpenExisting" | "primaryOwnership" | "defaultMediaType"
> & {
  // On phones the search is then on the same row, which leaves room for a plus alone.
  isBesideSearch: boolean;
};

/**
 * The "+ Add item" button, rendered on the server; the dialog loads on first
 * use. When a pick was left unsaved in the dialog, a "Finish adding" chip
 * next to it reopens the dialog on that pick.
 */
export function AddItemButton({
  onAdded,
  onOpenExisting,
  primaryOwnership,
  defaultMediaType,
  isBesideSearch,
}: AddItemButtonProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  // The draft the dialog was last opened on, if it was opened from the chip.
  // Each resume gets a new id, used as the dialog's key: it reads its draft
  // when it mounts, so resuming remounts it and a plain open unmounts the
  // resumed one.
  const [resumed, setResumed] = useState<{ id: number; draft: AddDraft } | null>(null);
  const draft = useAddDraft();
  const triggerRef = useRef<HTMLButtonElement>(null);

  function openDialog(resume: AddDraft | null) {
    if (resume) {
      setResumed({ id: (resumed?.id ?? 0) + 1, draft: resume });
    } else {
      // Starting over instead: the chip has been offered and passed up.
      clearAddDraft();
      setResumed(null);
    }
    setMounted(true);
    setOpen(true);
  }

  return (
    <>
      {draft && !open && (
        <LazyAddDraftChip
          title={draft.result.title}
          onPreload={preloadAddItemModal}
          onResume={() => openDialog(draft)}
          onDismiss={() => {
            clearAddDraft();
            triggerRef.current?.focus();
          }}
        />
      )}
      <Button
        ref={triggerRef}
        className={cn("shrink-0 whitespace-nowrap", isBesideSearch ? "col-start-3 row-start-2" : "col-span-3 justify-self-start")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={preloadAddItemModal}
        onFocus={preloadAddItemModal}
        onClick={() => openDialog(null)}
      >
        <span>
          + <span className={cn(isBesideSearch && "max-sm:sr-only")}>Add item</span>
        </span>
      </Button>
      {mounted && (
        <LazyAddItemModal
          // Remounts in a new section, so the search starts on its type.
          key={`${defaultMediaType}-${resumed?.id ?? 0}`}
          draft={resumed?.draft}
          open={open}
          onOpenChange={setOpen}
          returnFocusTo={triggerRef}
          onAdded={onAdded}
          onOpenExisting={onOpenExisting}
          primaryOwnership={primaryOwnership}
          defaultMediaType={defaultMediaType}
        />
      )}
    </>
  );
}
