import { LIST_NAMES } from "@/lib/added-notice";
import type { CatalogEntry, UnifiedSearchResult } from "@/types/media";

export type AddItemStep = "search" | "scan" | "choose" | "confirm" | "added";

interface Heading {
  title: string;
  description?: string;
}

const STEP_HEADINGS: Record<AddItemStep, Heading> = {
  search: { title: "Add an item", description: "Search for a movie, TV show, game, book, comic, or manga." },
  scan: {
    title: "Scan a barcode",
    description: "Scan a book or manga's ISBN, or the barcode on a movie, show, game, or comic.",
  },
  choose: { title: "Which one is it?", description: "Pick the one you have." },
  confirm: { title: "Add an item" },
  added: { title: "Add an item" },
};
const MANUAL_HEADING: Heading = {
  title: "Add by hand",
  description: "Type the details yourself. Automatic updates won't change them.",
};
const OWNED_BOOK_HEADING: Heading = {
  title: "You may already have this book",
  description: "Your copy has no ISBN yet, so this one can be saved to it.",
};

/** The Add Item dialog's heading, which on the confirm step depends on what was picked. */
export function addItemHeading(step: AddItemStep, selected: UnifiedSearchResult | null): Heading {
  if (step !== "confirm") return STEP_HEADINGS[step];
  if (selected?.source === "MANUAL") return MANUAL_HEADING;
  return selected?.ownedEntryId ? OWNED_BOOK_HEADING : STEP_HEADINGS.confirm;
}

/** What the dialog says once an item is saved. Empty before that. */
export function describeAdded(added: CatalogEntry | null, selected: UnifiedSearchResult | null): string {
  if (!added) return "";
  const { title } = added.mediaItem;
  return selected?.ownedEntryId ? `Saved the ISBN to “${title}”.` : `Added “${title}” to your ${LIST_NAMES[added.ownership]}.`;
}
