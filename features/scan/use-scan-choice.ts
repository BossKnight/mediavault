import { useState } from "react";
import { useSavedChoice } from "@/lib/layout-preference";
import { SCAN_CHOICE_COOKIE, type ScanChoice, readScanChoice, writeScanChoice } from "@/lib/scan-choice";
import type { MediaType } from "@/types/media";

/** The type and format being scanned, starting from the ones picked last time. */
export function useScanChoice(savedChoice: string | undefined) {
  const [saved, setSaved] = useSavedChoice(SCAN_CHOICE_COOKIE, savedChoice ?? "", decodeURIComponent);
  // Kept apart from the saved text, which leaves out a book's format even while it's in use.
  const [choice, setChoice] = useState(() => readScanChoice(saved));
  const [isFromLastTime, setIsFromLastTime] = useState(choice.format !== null);

  function change(next: ScanChoice) {
    setChoice(next);
    setIsFromLastTime(false);
    // Encoded because a typed platform can hold characters that would end the cookie early.
    setSaved(encodeURIComponent(writeScanChoice(next)));
  }

  return {
    ...choice,
    isFromLastTime,
    // One type's format means nothing for another, so it starts blank again.
    changeType: (mediaType: MediaType) => change({ mediaType, format: null }),
    changeFormat: (format: string | null) => change({ ...choice, format }),
  };
}
