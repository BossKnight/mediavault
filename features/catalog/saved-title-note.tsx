import { Check } from "@/components/ui/icons";
import type { SavedTitle } from "@/types/media";

function describeSaved({ ownership, copies, isByTitle }: SavedTitle): string {
  if (ownership === "WISHLIST") return isByTitle ? "Same title on your wishlist" : "On your wishlist";
  const place = isByTitle ? "Same title in your vault" : "In your vault";
  return copies.length > 0 ? `${place}: ${copies.join(", ")}` : place;
}

/** What the user already has of a title they're about to add. */
export function SavedTitleNote({ saved }: { saved: SavedTitle }) {
  return (
    <p className="mt-0.5 flex items-start gap-1 text-xs font-medium text-success">
      <Check className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{describeSaved(saved)}</span>
    </p>
  );
}
