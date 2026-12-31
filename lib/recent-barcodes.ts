import { withRecentCode } from "@/lib/barcode-input";

const KEY = "mediavault-recent-barcodes";

// Recent codes are a convenience, so a full or unavailable localStorage only means there are none.

export function loadRecentBarcodes(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Puts `code` first in the list, saves the list and returns it. */
export function saveRecentBarcode(current: string[], code: string): string[] {
  const next = withRecentCode(current, code);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The list lasts until the page closes.
  }
  return next;
}

export function clearRecentBarcodes() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing could have been saved either.
  }
}
