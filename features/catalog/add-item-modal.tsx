"use client";

import { type RefObject, useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { AddItemAddedStep } from "@/features/catalog/add-item-added-step";
import { AddItemChooseStep } from "@/features/catalog/add-item-choose-step";
import { AddItemConfirmStep } from "@/features/catalog/add-item-confirm-step";
import { AddItemSearchStep } from "@/features/catalog/add-item-search-step";
import { BarcodeScannerPanel } from "@/features/catalog/barcode-scanner-panel";
import { resultKey } from "@/features/catalog/search-result";
import { useItemSave } from "@/features/catalog/use-item-save";
import { useMediaSearch } from "@/features/catalog/use-media-search";
import { useNewItemPhotos } from "@/features/catalog/use-new-item-photos";
import { type AddDraft, clearAddDraft, saveAddDraft } from "@/lib/add-draft";
import { LIST_NAMES } from "@/lib/added-notice";
import type { CopyFields } from "@/lib/copies";
import { isIsbn } from "@/lib/isbn";
import { newManualItem } from "@/lib/manual-item";
import { scannedPart } from "@/lib/scanned-part";
import {
  hasPublisher,
  type BarcodeMatches,
  type CatalogEntry,
  type MediaType,
  type OwnershipStatus,
  type ScannedGame,
  type UnifiedSearchResult,
} from "@/types/media";

type Step = "search" | "scan" | "choose" | "confirm" | "added";

const STEP_HEADINGS: Record<Step, { title: string; description?: string }> = {
  search: { title: "Add an item", description: "Search for a movie, TV show, game, book, comic, or manga." },
  scan: {
    title: "Scan a barcode",
    description: "Scan a book or manga's ISBN, or the barcode on a movie, show, game, or comic.",
  },
  choose: { title: "Which one is it?", description: "Pick the one you have." },
  confirm: { title: "Add an item" },
  added: { title: "Add an item" },
};
const MANUAL_HEADING = {
  title: "Add by hand",
  description: "Type the details yourself. Automatic updates won't change them.",
};

const OWNED_BOOK_HEADING = {
  title: "You may already have this book",
  description: "Your copy has no ISBN yet, so this one can be saved to it.",
};

function confirmHeading(selected: UnifiedSearchResult | null) {
  if (selected?.source === "MANUAL") return MANUAL_HEADING;
  return selected?.ownedEntryId ? OWNED_BOOK_HEADING : STEP_HEADINGS.confirm;
}

interface AddItemModalProps {
  // Controlled by AddItemButton (features/catalog/lazy-modals.tsx), which
  // renders the trigger so it doesn't wait on this module to load.
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where focus goes when the dialog closes: the trigger, as Radix's own
  // DialogTrigger would do.
  returnFocusTo: RefObject<HTMLElement | null>;
  onAdded: (entry: CatalogEntry) => void;
  // Opens an entry the user already has, offered when they try to add it
  // again. Without it, that error has no "Open it" button.
  onOpenExisting?: (entry: CatalogEntry) => void;
  // Which list the primary button saves to: the list the user is looking at.
  // The other list is still offered as the secondary action.
  primaryOwnership?: OwnershipStatus;
  // The media type the search starts on: the section on screen.
  defaultMediaType?: MediaType;
  // An unsaved pick to start from, on the confirm step ("Finish adding").
  // Read once, when the dialog mounts.
  draft?: AddDraft | null;
}

/**
 * The full "Add Item" discovery flow, as steps of one dialog: search (with a
 * "Scan barcode" entry point on phones and tablets), scan, confirm, and a confirmation that offers
 * "Add another", so adding several items doesn't mean reopening the dialog. Keeping the scan
 * step inside the same Dialog instance, rather than opening a second,
 * nested one, avoids stacking two Radix dialog overlays on top of each
 * other.
 */
export function AddItemModal({
  open,
  onOpenChange,
  returnFocusTo,
  onAdded,
  onOpenExisting,
  primaryOwnership = "OWNED",
  defaultMediaType = "MOVIE",
  draft,
}: AddItemModalProps) {
  const [step, setStep] = useState<Step>(draft ? "confirm" : "search");
  const [mediaType, setMediaType] = useState<MediaType>(draft?.result.mediaType ?? defaultMediaType);
  const search = useMediaSearch(mediaType);
  // Titles added since the dialog opened, and to which list, so the
  // results can mark them ("In your vault") when the user adds another.
  const [addedLists, setAddedLists] = useState<Map<string, OwnershipStatus>>(() => new Map());
  // The titles a barcode could be, for the user to choose from.
  const [barcodeMatches, setBarcodeMatches] = useState<UnifiedSearchResult[]>([]);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [scannedGame, setScannedGame] = useState<ScannedGame | null>(null);
  // The printing a scan found, when the user's own book was picked in its place.
  const [separateBook, setSeparateBook] = useState<UnifiedSearchResult | null>(null);
  const [selected, setSelected] = useState<UnifiedSearchResult | null>(draft?.result ?? null);
  const [copies, setCopies] = useState<CopyFields[]>(draft?.copies ?? []);
  // The entry just saved, shown on the confirmation step.
  const [added, setAdded] = useState<CatalogEntry | null>(null);
  const photos = useNewItemPhotos();
  const save = useItemSave({
    selected,
    copies,
    finishEntry: photos.attachTo,
    onSaved: handleSaved,
    onFinished: () => setStep("added"),
  });

  // A pick on the confirm step is kept until it's saved or the user goes
  // back, so closing the dialog (or the session expiring) doesn't lose it:
  // the page offers it back as "Finish adding".
  useEffect(() => {
    if (step === "confirm" && selected?.title.trim()) saveAddDraft({ result: selected, copies });
  }, [step, selected, copies]);

  function handleSaved(entry: CatalogEntry) {
    if (selected) {
      setAddedLists((current) => new Map(current).set(resultKey(selected), entry.ownership));
    }
    onAdded(entry);
    setAdded(entry);
  }

  /**
   * Clears the pick and the save, back to the search step. The search is
   * kept, so "Back" returns to the results after a wrong pick.
   */
  function returnToSearch() {
    save.reset();
    photos.clear();
    setStep("search");
    setSelected(null);
    setSeparateBook(null);
    setAdded(null);
    setCopies([]);
    setScannedCode(null);
    setScannedGame(null);
  }

  function searchForScannedGame({ title }: ScannedGame) {
    returnToSearch();
    search.setQuery(title);
  }

  function startNewSearch() {
    returnToSearch();
    search.clearQuery();
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    if (next) return;
    returnToSearch();
    search.reset();
    setAddedLists(new Map());
  }

  function pick(result: UnifiedSearchResult, barcode = scannedCode, format = scannedGame?.platform ?? null) {
    if (barcode) {
      setCopies([{ format, edition: null, seasons: [], completeSeries: false, barcode, ...scannedPart(result) }]);
    }
    setSelected(result);
    setStep("confirm");
  }

  function addByHand() {
    setSelected(newManualItem(mediaType, search.trimmedQuery));
    setStep("confirm");
  }

  // A comic's barcode can be shared by several issues, a manga's title by several
  // editions, and an older paperback's barcode by several books, which the user picks from.
  // So can a game's title, as game shows and remakes do. Any other resolved barcode is treated as an unambiguous pick: it jumps straight
  // to the confirm step instead of dropping the user into a results list,
  // matching the "scan it and it's in your collection" point of scanning in
  // the first place. If the code turned out to be a book's ISBN, the media
  // type tab switches to match even if a different tab was active.
  function handleBarcodeResults({ results, game }: BarcodeMatches, code: string) {
    const [first, second] = results;
    if (!first) return;
    setScannedCode(code);
    setScannedGame(game ?? null);
    setMediaType(first.mediaType);
    // The found printing looks like the better match, so listing both leads to adding the book twice.
    if (first.ownedEntryId && second && !second.ownedEntryId && results.length === 2) {
      setSeparateBook(second);
      pick(first, code);
      return;
    }
    const isShared = (hasPublisher(first.mediaType) || first.mediaType === "BOOK") && results.length > 1;
    if (isShared || game?.isCertain === false) {
      setBarcodeMatches(results);
      setStep("choose");
      return;
    }
    pick(first, code, game?.platform);
  }

  let addedMessage = "";
  if (added && selected?.ownedEntryId) addedMessage = `Saved the ISBN to “${added.mediaItem.title}”.`;
  else if (added) addedMessage = `Added “${added.mediaItem.title}” to your ${LIST_NAMES[added.ownership]}.`;
  // One live region for the whole dialog, always mounted so changes to it
  // are announced (a region that mounts with its message often isn't).
  // On the confirm step it follows the save: "Saving..." while the spinner
  // shows, then the added message with the check, which the "added" step
  // keeps, so it's announced once.
  let statusMessage = "";
  if (step === "added" || save.state === "success") statusMessage = addedMessage;
  else if (step === "search") statusMessage = search.statusMessage;
  else if (save.state === "loading" && selected) statusMessage = `Saving “${selected.title}”...`;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        {...(step === "confirm" ? confirmHeading(selected) : STEP_HEADINGS[step])}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <p role="status" className="sr-only">
          {statusMessage}
        </p>

        {step === "search" && (
          <AddItemSearchStep
            mediaType={mediaType}
            onMediaTypeChange={setMediaType}
            search={search}
            addedLists={addedLists}
            onScan={() => setStep("scan")}
            onSelect={(result) => pick(result, null)}
            onAddByHand={addByHand}
          />
        )}

        {step === "scan" && (
          <BarcodeScannerPanel
            mediaType={mediaType}
            onResults={handleBarcodeResults}
            onBack={() => setStep("search")}
          />
        )}

        {step === "choose" && (
          <AddItemChooseStep
            results={barcodeMatches}
            addedLists={addedLists}
            onSelect={(result) => pick(result)}
            onSearchByTitle={scannedGame ? () => searchForScannedGame(scannedGame) : undefined}
            onBack={() => setStep("scan")}
          />
        )}

        {step === "confirm" && selected?.mediaType === "BOOK" && scannedCode && !isIsbn(scannedCode) && (
          <p className="mb-4 text-sm text-surface-foreground">
            Is this your book? Older barcodes don&apos;t carry the full ISBN, so check the title before you add it.
          </p>
        )}
        {step === "confirm" && selected?.mediaType === "MANGA" && scannedCode && selected.volumeNumber === undefined && (
          <p className="mb-4 text-sm text-surface-foreground">
            Which volume is it? The barcode only led to the series, so choose the volume below.
          </p>
        )}
        {step === "confirm" && selected && (
          <AddItemConfirmStep
            key={resultKey(selected)}
            selected={selected}
            onSelectedChange={setSelected}
            photos={photos}
            copies={copies}
            onCopiesChange={setCopies}
            save={save}
            onAddSeparately={selected.ownedEntryId && separateBook ? () => setSelected(separateBook) : undefined}
            primaryOwnership={selected.ownedEntryId ? "OWNED" : primaryOwnership}
            onOpenExisting={
              onOpenExisting &&
              ((entry) => {
                onOpenExisting(entry);
                handleOpenChange(false);
              })
            }
            onBack={() => {
              returnToSearch();
              clearAddDraft();
            }}
          />
        )}

        {step === "added" && added && (
          <AddItemAddedStep
            entry={added}
            message={addedMessage}
            photoError={photos.error}
            onDone={() => handleOpenChange(false)}
            onAddAnother={startNewSearch}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
