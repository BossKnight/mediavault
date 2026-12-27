import { useRef, useState } from "react";
import { LazyLetterDialog, preloadLetterDialog } from "@/features/catalog/lazy-modals";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";

/** Opens the letters that a list sorted by title can jump to. */
export function JumpToLetter({ pages }: { pages: ReturnType<typeof useCatalogPages> }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Jump to a letter"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={preloadLetterDialog}
        onFocus={preloadLetterDialog}
        onClick={() => setOpen(true)}
        className="focus-ring h-10 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-surface-foreground transition-colors hover:bg-surface-raised sm:h-9 xl:self-start"
      >
        A to Z
      </button>
      {open && <LazyLetterDialog pages={pages} onClose={() => setOpen(false)} returnFocusTo={triggerRef} />}
    </>
  );
}
