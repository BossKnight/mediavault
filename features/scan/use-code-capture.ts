import { useRef, useState } from "react";
import type { useScans } from "@/features/scan/use-scans";
import { cleanBarcodeInput } from "@/lib/barcode-input";
import type { MediaType } from "@/types/media";
import type { ScanOutcome } from "@/types/scan";

// How long before the camera may try a barcode again after it couldn't be saved.
const RETRY_AFTER_MS = 3000;
const VIBRATION_MS = 60;

export interface CaptureMessage {
  tone: "saved" | "known" | "owned" | "error";
  text: string;
  // Named under the message: the copies in the vault with this barcode.
  ownedCopies?: string[];
}

const describeKnown = (code: string, outcome: ScanOutcome): CaptureMessage =>
  "ownedCopies" in outcome
    ? { tone: "owned", text: "You own this", ownedCopies: outcome.ownedCopies }
    : { tone: "known", text: `Already scanned ${code}` };

/** Saves barcodes from the camera or typing, each once, and says what happened to the latest. */
export function useCodeCapture(save: ReturnType<typeof useScans>["save"], mediaType: MediaType, format: string | null) {
  const [message, setMessage] = useState<CaptureMessage | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const lastReadRef = useRef<string | null>(null);
  // What to say when the camera comes back to a barcode it has read.
  const knownCodesRef = useRef(new Map<string, CaptureMessage>());
  const shownCodeRef = useRef<string | null>(null);
  const isSavingRef = useRef(false);
  const retryAtRef = useRef(0);

  async function saveCode(code: string): Promise<boolean> {
    isSavingRef.current = true;
    try {
      const outcome = await save({ code, mediaType, format });
      const known = describeKnown(code, outcome);
      const isNew = "isNew" in outcome && outcome.isNew;
      knownCodesRef.current.set(`${mediaType}:${code}`, known);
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

  // The camera sees the same barcode in many frames. It has to be read the
  // same twice running, since a blurred frame can pass for another barcode.
  function handleRead(code: string) {
    const isRepeat = code === lastReadRef.current;
    lastReadRef.current = code;
    if (!isRepeat || isSavingRef.current || Date.now() < retryAtRef.current) return;
    const known = knownCodesRef.current.get(`${mediaType}:${code}`);
    if (!known) {
      void saveCode(code);
      return;
    }
    if (shownCodeRef.current !== code) setMessage(known);
    shownCodeRef.current = code;
  }

  return { message, savedCount, handleRead, saveTyped: (typed: string) => saveCode(cleanBarcodeInput(typed)) };
}
