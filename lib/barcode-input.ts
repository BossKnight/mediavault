// Pure helpers for the barcode manual-entry path. Kept separate from
// barcode-scanner-panel.tsx so the actual logic (what counts as a
// complete code, how the recent-codes list is maintained) is unit
// tested directly, instead of only indirectly through the component.

/** Strips everything but digits and the ISBN-10 check character "X". */
export function cleanBarcodeInput(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, "").toUpperCase();
}

// The lengths a real, complete barcode actually comes in: ISBN-10, EAN-8,
// UPC-A, and ISBN-13/EAN-13. A manually-typed or pasted code at one of
// these lengths is ready to look up without waiting for an explicit
// submit — this is what makes manual entry fast enough to be the primary
// path rather than a fallback.
const COMPLETE_LENGTHS = new Set([8, 10, 12, 13]);

export function isCompleteBarcodeLength(code: string): boolean {
  return COMPLETE_LENGTHS.has(code.length);
}

/** Moves `code` to the front of the recent-codes list, deduped and capped. */
export function withRecentCode(current: string[], code: string, max = 5): string[] {
  return [code, ...current.filter((existing) => existing !== code)].slice(0, max);
}
