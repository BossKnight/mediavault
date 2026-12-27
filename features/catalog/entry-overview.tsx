import type { ReactNode } from "react";
import { BookOverview } from "@/features/catalog/book-overview";
import { GameOverview } from "@/features/catalog/game-overview";
import { PublicationOverview } from "@/features/catalog/publication-overview";
import { ScreenOverview } from "@/features/catalog/screen-overview";
import { hasImdbData, hasPublisher, type CatalogEntry } from "@/types/media";

export interface EntryOverviewProps {
  entry: CatalogEntry;
  // The page's own heading, or one inside the vault's details pane.
  headingLevel: "h1" | "h2";
  // Buttons under the cover and title.
  actions: ReactNode;
}

/** Everything known about an entry, to read: the title's details, then the user's own. */
export function EntryOverview(props: EntryOverviewProps) {
  const { mediaType } = props.entry.mediaItem;
  if (hasPublisher(mediaType)) return <PublicationOverview {...props} />;
  if (hasImdbData(mediaType)) return <ScreenOverview {...props} />;
  return mediaType === "GAME" ? <GameOverview {...props} /> : <BookOverview {...props} />;
}
