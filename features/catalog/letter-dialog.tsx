"use client";

import { type RefObject, useRef, useState } from "react";
import { Loader } from "@/components/ui/icons";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useLetterStarts } from "@/features/catalog/use-letter-starts";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import { CATALOG_PAGE_SIZE } from "@/lib/page-size";
import { showEntryInList } from "@/lib/show-entry-in-list";
import { OTHER_TITLES } from "@/lib/title-letter";

const LETTERS = [OTHER_TITLES, ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

interface LetterDialogProps {
  pages: ReturnType<typeof useCatalogPages>;
  onClose: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}

/** Every letter, each of which scrolls the list to its first title, loading what's in between. */
export function LetterDialog({ pages, onClose, returnFocusTo }: LetterDialogProps) {
  const { starts, error } = useLetterStarts(pages.listKey);
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const chosenId = useRef<string | null>(null);

  async function jumpTo(letter: string, start: number) {
    const missing = start + 1 - pages.entries.length;
    let { entries } = pages;
    if (missing > 0) {
      setFailed(false);
      setOpening(letter);
      const added = await pages.loadMore(missing + CATALOG_PAGE_SIZE);
      setOpening(null);
      if (!added) {
        setFailed(true);
        return;
      }
      entries = [...entries, ...added];
    }
    chosenId.current = entries[start]?.id ?? null;
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Jump to a letter"
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (chosenId.current) showEntryInList(chosenId.current);
          else returnFocusTo.current?.focus();
        }}
        className="p-4 sm:max-w-md sm:p-6"
      >
        <div className="grid grid-cols-7 gap-1.5" aria-busy={!starts && !error}>
          {LETTERS.map((letter) => {
            const start = starts?.get(letter);
            return (
              <button
                key={letter}
                type="button"
                aria-label={letter === OTHER_TITLES ? "Numbers and symbols" : letter}
                disabled={start === undefined || opening !== null}
                onClick={() => start !== undefined && void jumpTo(letter, start)}
                className="focus-ring flex h-11 items-center justify-center rounded-lg border border-border text-sm font-semibold text-surface-foreground transition-colors hover:bg-surface-raised disabled:cursor-not-allowed disabled:border-transparent disabled:opacity-40 disabled:hover:bg-transparent"
              >
                {opening === letter ? <Loader className="h-4 w-4" aria-hidden="true" /> : letter}
              </button>
            );
          })}
        </div>
        <p role="status" className="sr-only">
          {opening && `Loading titles up to ${opening}...`}
        </p>
        {(error || failed) && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error ?? "Couldn't load that far. Try again."}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
