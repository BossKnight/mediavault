import { useEffect, useReducer, useRef, useState } from "react";
import type { ScanItem } from "@/features/scan/scan-item";
import { ScanRequestError, lookUpScan } from "@/features/scan/scan-requests";
import { type BarcodeKind, barcodeKind } from "@/lib/barcode-input";
import type { Scan } from "@/types/scan";

// A shorter wait is just the pace lookups keep to, not worth a message.
const LONG_WAIT_SECONDS = 2 * 60;

const LONG_WAIT_MESSAGES: Record<BarcodeKind, string> = {
  product:
    "Today's lookups for discs and games are used up. Your scans are saved, so open this page tomorrow to look up the rest.",
  comic: "Comic and manga lookups are used up for the next hour. Your scans are saved.",
  isbn: "Book lookups are used up for the next hour. Your scans are saved.",
};

const kindOf = ({ scan }: ScanItem) => barcodeKind(scan.code, scan.mediaType);

interface ScanLookupOptions {
  items: ScanItem[];
  onFound: (scan: Scan) => void;
  onFailed: (id: string, message: string) => void;
}

/** Looks up waiting scans one at a time while the page is open, pausing whenever a limit is reached. */
export function useScanLookups({ items, onFound, onFailed }: ScanLookupOptions) {
  const [notices, setNotices] = useState<Partial<Record<BarcodeKind, string>>>({});
  // Set when the rest would fail the same way, until the user tries again.
  const [stopMessage, setStopMessage] = useState<string | null>(null);
  const [checks, checkAgain] = useReducer((count: number) => count + 1, 0);
  const isBusyRef = useRef(false);
  const pausedUntilRef = useRef<Partial<Record<BarcodeKind, number>>>({});

  function pause(kind: BarcodeKind, seconds: number) {
    pausedUntilRef.current[kind] = Date.now() + seconds * 1000;
    setNotices((current) => ({ ...current, [kind]: seconds > LONG_WAIT_SECONDS ? LONG_WAIT_MESSAGES[kind] : undefined }));
  }

  async function lookUp(item: ScanItem) {
    try {
      onFound(await lookUpScan(item.scan.id));
    } catch (error) {
      if (!(error instanceof ScanRequestError)) throw error;
      if (error.retryAfterSeconds !== null) pause(kindOf(item), error.retryAfterSeconds);
      else if (error.status === null || error.status === 401) setStopMessage(error.message);
      else onFailed(item.scan.id, error.message);
    } finally {
      isBusyRef.current = false;
      checkAgain();
    }
  }

  useEffect(() => {
    if (isBusyRef.current || stopMessage) return;
    const waiting = items.filter(({ status, error }) => status === "waiting" && !error);
    if (waiting.length === 0) return;

    const pausedUntil = (item: ScanItem) => pausedUntilRef.current[kindOf(item)] ?? 0;
    const next = waiting.find((item) => pausedUntil(item) <= Date.now());
    if (next) {
      isBusyRef.current = true;
      void lookUp(next);
      return;
    }
    const timer = setTimeout(checkAgain, Math.min(...waiting.map(pausedUntil)) - Date.now());
    return () => clearTimeout(timer);
    // `checks` runs this again when a lookup ends or a pause is over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, stopMessage, checks]);

  return {
    notices: Object.values(notices).filter((notice) => notice !== undefined),
    stopMessage,
    resume: () => setStopMessage(null),
  };
}
