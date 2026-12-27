import { MAX_PLATFORM_LENGTH } from "@/lib/platforms";
import { MEDIA_TYPES, PHYSICAL_FORMATS, type MediaType } from "@/types/media";

/** What the Scan page is set to: every barcode scanned is saved as this type, in this format. */
export interface ScanChoice {
  mediaType: MediaType;
  format: string | null;
}

// A cookie rather than localStorage, so the server renders the last choice straight away
// instead of showing Movies first.
export const SCAN_CHOICE_COOKIE = "mediavault-scan-choice";

const DEFAULT_CHOICE: ScanChoice = { mediaType: "MOVIE", format: null };
const SEPARATOR = ":";

/**
 * Whether a format may carry over to the next visit. A printed item's may not: a chosen format
 * outranks what its listing proves, so an old one would overrule proof or fill in a guess.
 */
function canRememberFormat(mediaType: MediaType, format: string): boolean {
  // Any platform can be typed for a game, so only its length can be checked.
  if (mediaType === "GAME") return format.length <= MAX_PLATFORM_LENGTH;
  const isDisc = mediaType === "MOVIE" || mediaType === "TV";
  return isDisc && PHYSICAL_FORMATS.some((known) => known === format);
}

/** The part of a choice to remember, as text for the cookie. */
export function writeScanChoice({ mediaType, format }: ScanChoice): string {
  const kept = format && canRememberFormat(mediaType, format) ? format : "";
  return mediaType + SEPARATOR + kept;
}

/** The remembered choice. The browser holds the text and can change it, so anything unknown is ignored. */
export function readScanChoice(saved: string | undefined): ScanChoice {
  const [type, ...rest] = (saved ?? "").split(SEPARATOR);
  const mediaType = MEDIA_TYPES.find((known) => known === type);
  if (!mediaType) return DEFAULT_CHOICE;
  // Joined again because a typed platform can contain the separator.
  const format = rest.join(SEPARATOR).trim();
  return { mediaType, format: format && canRememberFormat(mediaType, format) ? format : null };
}
