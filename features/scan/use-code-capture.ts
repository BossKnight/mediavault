import { useRef, useState } from "react";
import type { useScans } from "@/features/scan/use-scans";
import { cleanBarcodeInput } from "@/lib/barcode-input";
import type { MediaType } from "@/types/media";

// How long before the camera may try a barcode again after it couldn't be saved.
const RETRY_AFTER_MS = 3000;
const VIBRATION_MS = 60;

export interface CaptureMessage {
  tone: "saved" | "known" | "error";
  text: string;
}

/** Saves barcodes from the camera or typing, each once, and says what happened to the latest. */
export function useCodeCapture(save: ReturnType<typeof useScans>["save"], mediaType: MediaType, format: string | null) {
  const [message, setMessage] = useState<CaptureMessage | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const lastReadRef = useRef<string | null>(null);
  const savedCodesRef = useRef(new Set<string>());
  const isSavingRef = useRef(false);
  const retryAtRef = useRef(0);

  async function saveCode(code: string): Promise<boolean> {
    isSavingRef.current = true;
    try {
      const { isNew } = await save({ code, mediaType, format });
      savedCodesRef.current.add(`${mediaType}:${code}`);
      if (isNew) setSavedCount((count) => count + 1);
      setMessage(isNew ? { tone: "saved", text: `Saved ${code}` } : { tone: "known", text: `Already scanned ${code}` });
      navigator.vibrate?.(VIBRATION_MS);
      return true;
    } catch (error) {
      retryAtRef.current = Date.now() + RETRY_AFTER_MS;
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
    if (savedCodesRef.current.has(`${mediaType}:${code}`)) {
      setMessage((current) => (current?.text.endsWith(code) ? current : { tone: "known", text: `Already scanned ${code}` }));
      return;
    }
    void saveCode(code);
  }

  return { message, savedCount, handleRead, saveTyped: (typed: string) => saveCode(cleanBarcodeInput(typed)) };
}
