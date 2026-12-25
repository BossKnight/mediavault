"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { apiErrorMessage } from "@/lib/session-expired";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/icons";
import { OwnedCopiesNote } from "@/features/catalog/owned-copies-note";
import { IsbnXButton } from "@/features/catalog/isbn-x-button";
import { PrintedIsbnSwitch } from "@/features/catalog/printed-isbn-switch";
import { useBarcodeCamera } from "@/features/catalog/use-barcode-camera";
import { usePrintedIsbn } from "@/features/catalog/use-printed-isbn";
import { cleanBarcodeInput, isCompleteBarcodeLength, isFinishedBarcode, withRecentCode } from "@/lib/barcode-input";
import { withSbnZero } from "@/lib/isbn";
import { useMediaQuery } from "@/lib/use-media-query";
import { hasPublisher, type MediaType, type UnifiedSearchResult } from "@/types/media";

const RECENT_CODES_KEY = "mediavault-recent-barcodes";
// How long typing must pause before a finished-looking code is looked up.
const TYPING_PAUSE_MS = 500;

function loadRecentCodes(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_CODES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface BarcodeScannerPanelProps {
  mediaType: MediaType;
  onResults: (results: UnifiedSearchResult[], code: string) => void;
  onBack: () => void;
}

/**
 * The barcode entry step, rendered inside AddItemModal's single dialog
 * rather than its own nested Dialog (see AddItemModal for why).
 *
 * Manual entry is the primary path here, not a fallback: camera decoding
 * only works where the browser implements BarcodeDetector, which Safari
 * and Firefox don't, so a flow that depends on the camera working doesn't
 * work for a large share of phones. A pasted code is looked up right away
 * and a typed one after a short pause, and recent codes are kept one tap
 * away, so this path stays fast with or without a camera.
 *
 * AddItemModal mounts this fresh each time the step is entered and
 * unmounts it on leaving, so "start the camera on mount, stop it on
 * unmount" is this component's whole camera lifecycle, no open/close
 * prop needed.
 */
export function BarcodeScannerPanel({ mediaType, onResults, onBack }: BarcodeScannerPanelProps) {
  const typingTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Computed once on mount: this panel only mounts after a user clicks
  // "Scan barcode", so it never renders on the server.
  const [cameraSupported] = useState(() => Boolean(window.BarcodeDetector));
  const [manualCode, setManualCode] = useState("");
  const [recentCodes, setRecentCodes] = useState<string[]>([]);
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [ownedCopies, setOwnedCopies] = useState<string[]>([]);
  const manualCodeId = useId();
  // On a touch screen, focusing the field would open the keyboard over the
  // camera. The dialog itself takes focus there instead.
  const hasPrecisePointer = useMediaQuery("(pointer: fine)");

  useEffect(() => {
    setRecentCodes(loadRecentCodes());
    return () => clearTimeout(typingTimerRef.current);
  }, []);

  const printed = usePrintedIsbn();
  const { videoRef, state: cameraState, start, stop } = useBarcodeCamera({
    startsOnMount: cameraSupported,
    intervalMs: 400,
    readsBooks: mediaType === "BOOK",
    printedReader: printed.reader,
    onRead: (code) => {
      stop();
      void performLookup(code);
    },
  });

  // The camera stops once a code is read, and isn't restarted automatically
  // after a failed lookup: it would immediately re-read the same barcode.
  function handleScanAgain() {
    setLookupError(null);
    start();
  }

  async function performLookup(code: string) {
    clearTimeout(typingTimerRef.current);
    setLooking(true);
    setLookupError(null);
    setOwnedCopies([]);
    setRecentCodes((current) => {
      const next = withRecentCode(current, code);
      try {
        localStorage.setItem(RECENT_CODES_KEY, JSON.stringify(next));
      } catch {
        // Recent codes are a convenience, not required for the lookup
        // itself: a full or unavailable localStorage just means the
        // list doesn't persist this time.
      }
      return next;
    });

    try {
      const response = await fetch(
        `/api/barcode?code=${encodeURIComponent(code)}&type=${mediaType.toLowerCase()}`,
      );
      const data = await response.json();

      if (!response.ok) {
        setLookupError(apiErrorMessage(response, data, "Couldn't look up that barcode."));
        return;
      }
      if (data.ownedCopies) {
        setOwnedCopies(data.ownedCopies as string[]);
        return;
      }
      if (!data.results || data.results.length === 0) {
        setLookupError(
          mediaType === "BOOK"
            ? "No book found for that number. Try the ISBN from the copyright page, or search by title."
            : "No match found for that barcode. Try searching by title instead.",
        );
        return;
      }

      onResults(data.results as UnifiedSearchResult[], code);
    } catch {
      setLookupError("Couldn't look up that barcode. Check your connection and try again.");
    } finally {
      setLooking(false);
    }
  }

  function handleTyping(raw: string) {
    const cleaned = cleanBarcodeInput(raw);
    setManualCode(cleaned);
    clearTimeout(typingTimerRef.current);
    if (isFinishedBarcode(cleaned, mediaType) && !looking) {
      typingTimerRef.current = setTimeout(() => void performLookup(cleaned), TYPING_PAUSE_MS);
    }
  }

  // A pasted or recent code arrives whole, so it's looked up right away
  // rather than waiting for the user to also hit "Look up."
  function handleWholeCode(raw: string) {
    clearTimeout(typingTimerRef.current);
    const cleaned = cleanBarcodeInput(raw);
    setManualCode(cleaned);
    if (isCompleteBarcodeLength(cleaned, mediaType) && !looking) {
      void performLookup(cleaned);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (!text) return;
    event.preventDefault();
    handleWholeCode(text);
  }

  function handleManualSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!manualCode || looking) return;
    void performLookup(withSbnZero(manualCode));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
        <div className="flex flex-col gap-1.5 text-sm">
          <label htmlFor={manualCodeId} className="font-medium text-surface-foreground">
            Barcode or ISBN number
          </label>
          <div className="flex gap-2">
            <Input
              id={manualCodeId}
              value={manualCode}
              onChange={(event) => handleTyping(event.target.value)}
              onPaste={handlePaste}
              placeholder="e.g. 9780261103573"
              inputMode="numeric"
              className="flex-1"
              autoFocus={hasPrecisePointer}
            />
            <IsbnXButton code={manualCode} onAdd={handleWholeCode} />
            <Button type="submit" disabled={!manualCode || looking}>
              {looking ? "Looking up..." : "Look up"}
            </Button>
          </div>
          <span className="text-xs text-muted-foreground">
            {mediaType === "MANGA" && "Use the barcode that starts with 978 or 979: it says which volume it is."}
            {mediaType === "COMIC" &&
              "Include the small digits to the right of the barcode: they say which issue it is. No small digits? Press Look up."}
            {mediaType === "BOOK" &&
              "No barcode? Type the ISBN or SBN from the copyright page. On an older paperback, include the 5 small digits to the right of the barcode."}
            {!hasPublisher(mediaType) &&
              mediaType !== "BOOK" &&
              "Type it, paste it, or scan it with a handheld scanner. The lookup starts once the number is complete."}
          </span>
        </div>

        {recentCodes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Recent:</span>
            {recentCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleWholeCode(code)}
                disabled={looking}
                className="focus-ring rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                {code}
              </button>
            ))}
          </div>
        )}
      </form>

      {lookupError && <ErrorMessage message={lookupError} />}
      <div role="status">
        {ownedCopies.length > 0 && (
          <div className="rounded-lg border border-border bg-surface-raised p-4">
            <p className="text-sm font-medium text-surface-foreground">You own this</p>
            <OwnedCopiesNote copies={ownedCopies} />
          </div>
        )}
      </div>

      {cameraState === "failed" && (
        <p role="alert" className="text-sm text-danger">
          Camera access wasn&apos;t available. Use the barcode number above instead.
        </p>
      )}

      {cameraSupported && cameraState !== "failed" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <span className="h-px flex-1 bg-border" aria-hidden />
            or use your camera
            <span className="h-px flex-1 bg-border" aria-hidden />
          </div>
          <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-8 rounded-lg border-2 border-white/70" />
            {looking && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-sm text-white">
                <Loader className="h-4 w-4" />
                Looking that up...
              </div>
            )}
            {cameraState === "off" && !looking && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                <Button type="button" variant="secondary" onClick={handleScanAgain}>
                  Scan again
                </Button>
              </div>
            )}
          </div>
          {mediaType === "BOOK" && <PrintedIsbnSwitch printed={printed} />}
        </div>
      )}

      <Button type="button" variant="secondary" onClick={onBack} disabled={looking}>
        Back
      </Button>
    </div>
  );
}
