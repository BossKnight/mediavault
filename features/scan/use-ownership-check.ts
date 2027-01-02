import { useRef, useState } from "react";
import { checkOwnership, type ScanRequestError } from "@/features/scan/scan-requests";
import { cleanBarcodeInput } from "@/lib/barcode-input";
import type { MediaType } from "@/types/media";
import type { OwnershipAnswer } from "@/types/scan";

const VIBRATION_MS = 60;

export type OwnershipCheck =
  | { state: "idle" }
  | { state: "checking"; code: string }
  | { state: "answered"; code: string; answer: OwnershipAnswer }
  | { state: "failed"; code: string; message: string; canRetry: boolean };

function failedCheck(code: string, { message, status }: ScanRequestError): OwnershipCheck {
  // 400 means the number itself is refused, so the same number would fail every time.
  return { state: "failed", code, message, canRetry: status !== 400 };
}

/** Asks whether each barcode's title is in the vault, one at a time, and keeps the latest answer on screen. */
export function useOwnershipCheck(mediaType: MediaType) {
  const [check, setCheck] = useState<OwnershipCheck>({ state: "idle" });
  // Discs and games have 100 lookups a day, so going back to one doesn't spend another.
  const answersRef = useRef(new Map<string, OwnershipAnswer>());
  const shownKeyRef = useRef<string | null>(null);
  const isCheckingRef = useRef(false);
  // Bumped when the type changes, so a late answer for the last one is dropped.
  const sessionRef = useRef(0);

  async function run(code: string): Promise<boolean> {
    const key = `${mediaType}:${code}`;
    const session = sessionRef.current;
    shownKeyRef.current = key;
    isCheckingRef.current = true;
    setCheck({ state: "checking", code });
    try {
      const answer = answersRef.current.get(key) ?? (await checkOwnership(code, mediaType));
      answersRef.current.set(key, answer);
      if (session !== sessionRef.current) return false;
      setCheck({ state: "answered", code, answer });
      navigator.vibrate?.(VIBRATION_MS);
      return true;
    } catch (error) {
      if (session === sessionRef.current) setCheck(failedCheck(code, error as ScanRequestError));
      return false;
    } finally {
      if (session === sessionRef.current) isCheckingRef.current = false;
    }
  }

  return {
    check,
    // The camera sees the same barcode in many frames. One that failed waits for "Try again".
    handleRead: (code: string) => {
      if (!isCheckingRef.current && shownKeyRef.current !== `${mediaType}:${code}`) void run(code);
    },
    /** Whether it was answered. */
    checkTyped: async (typed: string) => !isCheckingRef.current && run(cleanBarcodeInput(typed)),
    clear: () => {
      sessionRef.current++;
      shownKeyRef.current = null;
      isCheckingRef.current = false;
      setCheck({ state: "idle" });
    },
  };
}
