"use client";

import { type ComponentProps, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { X } from "@/components/ui/icons";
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
>;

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
        // Below lg it gets a row of its own under the toolbar (the toolbar
        // wraps while it's there); from lg up it sits before the button.
        // The max width caps how wide a long title can make the toolbar.
        <div
          data-add-draft
          className="order-last flex w-full min-w-0 items-center rounded-full border border-border bg-surface text-sm sm:max-w-[16rem] lg:order-none lg:w-auto"
        >
          <button
            type="button"
            className="focus-ring min-w-0 flex-1 truncate rounded-l-full py-1.5 pl-3 pr-1 text-left text-surface-foreground hover:underline"
            onPointerEnter={preloadAddItemModal}
            onFocus={preloadAddItemModal}
            onClick={() => openDialog(draft)}
          >
            Finish adding <span className="font-medium">“{draft.result.title}”</span>
          </button>
          <button
            type="button"
            aria-label={`Dismiss, don't add “${draft.result.title}”`}
            className="focus-ring shrink-0 rounded-r-full py-1.5 pl-1 pr-2.5 text-muted-foreground hover:text-surface-foreground"
            onClick={() => {
              clearAddDraft();
              triggerRef.current?.focus();
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <Button
        ref={triggerRef}
        className="shrink-0 whitespace-nowrap"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={preloadAddItemModal}
        onFocus={preloadAddItemModal}
        onClick={() => openDialog(null)}
      >
        + Add item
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
