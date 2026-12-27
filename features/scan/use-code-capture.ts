import { useRef, useState } from "react";
import type { useScans } from "@/features/scan/use-scans";
import { cleanBarcodeInput } from "@/lib/barcode-input";
import type { MediaType } from "@/types/media";
import type { ScanOutcome } from "@/types/scan";

// How long before the camera may try a barcode again after it couldn't be saved.
const RETRY_AFTER_MS = 3000;
const VIBRATION_MS = 60;
// The camera reads a barcode it can see several times a second, so a gap this long means it was taken away.
const OUT_OF_VIEW_MS = 1500;

export interface CaptureMessage {
  tone: "saved" | "known" | "owned" | "error";
  text: string;
  // Named under the message: the copies in the vault with this barcode.
  ownedCopies?: string[];
}

interface KnownCode {
  message: CaptureMessage;
  // The scan it was saved as. Null when it's on a copy in the vault, which stays known.
  scanId: string | null;
}

const describeKnown = (code: string, outcome: ScanOutcome): CaptureMessage =>
  "ownedCopies" in outcome
    ? { tone: "owned", text: "You own this", ownedCopies: outcome.ownedCopies }
    : { tone: "known", text: `Already scanned ${code}` };

/** Saves barcodes from the camera or typing, each once, and says what happened to the latest. */
export function useCodeCapture(
  { save, isPending }: Pick<ReturnType<typeof useScans>, "save" | "isPending">,
  mediaType: MediaType,
  format: string | null,
) {
  const [message, setMessage] = useState<CaptureMessage | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  // What to say when the camera comes back to a barcode it has read.
  const knownCodesRef = useRef(new Map<string, KnownCode>());
  const shownCodeRef = useRef<string | null>(null);
  const lastReadRef = useRef({ code: "", at: 0 });
  const isSavingRef = useRef(false);
  const retryAtRef = useRef(0);

  async function saveCode(code: string): Promise<boolean> {
    isSavingRef.current = true;
    try {
      const outcome = await save({ code, mediaType, format });
      const known = describeKnown(code, outcome);
      const isNew = "isNew" in outcome && outcome.isNew;
      knownCodesRef.current.set(`${mediaType}:${code}`, { message: known, scanId: "scan" in outcome ? outcome.scan.id : null });
      if (isNew) setSavedCount((count) => count + 1);
      setMessage(isNew ? { tone: "saved", text: `Saved ${code}` } : known);
      shownCodeRef.current = code;
      navigator.vibrate?.(VIBRATION_MS);
      return true;
    } catch (error) {
      retryAtRef.current = Date.now() + RETRY_AFTER_MS;
      shownCodeRef.current = null;
      setMessage({ tone: "error", text: (error as Error).message });
      return false;
    } finally {
      isSavingRef.current = false;
    }
  }

  // The camera sees the same barcode in many frames.
  function handleRead(code: string) {
    const lastRead = lastReadRef.current;
    const stayedInView = lastRead.code === code && Date.now() - lastRead.at < OUT_OF_VIEW_MS;
    lastReadRef.current = { code, at: Date.now() };
    if (isSavingRef.current || Date.now() < retryAtRef.current) return;
    const known = knownCodesRef.current.get(`${mediaType}:${code}`);
    // Once its scan is removed or added, a barcode can be scanned again. Not while it stays in view, though, or
    // removing a scan would save it straight back.
    const isForgotten = known && known.scanId !== null && !isPending(known.scanId) && !stayedInView;
    if (!known || isForgotten) {
      void saveCode(code);
      return;
    }
    if (shownCodeRef.current !== code) setMessage(known.message);
    shownCodeRef.current = code;
  }

  return { message, savedCount, handleRead, saveTyped: (typed: string) => saveCode(cleanBarcodeInput(typed)) };
}
