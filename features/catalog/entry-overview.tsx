import type { ReactNode } from "react";
import { CoverGallery } from "@/features/catalog/cover-gallery";
import { CreditsSection } from "@/features/catalog/credits-section";
import { GameOverview } from "@/features/catalog/game-overview";
import { ImdbSummary } from "@/features/catalog/imdb-summary";
import { PublicationOverview } from "@/features/catalog/publication-overview";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import {
  formatLabel,
  getDisplayTitle,
  hasCredits,
  hasImdbData,
  hasPublisher,
  platformName,
  type CatalogEntry,
} from "@/types/media";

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
  return mediaType === "GAME" ? <GameOverview {...props} /> : <TitleOverview {...props} />;
}

function TitleOverview({ entry, headingLevel: Heading, actions }: EntryOverviewProps) {
  const { mediaItem } = entry;
  const { mediaType } = mediaItem;
  const title = getDisplayTitle(entry);
  const facts = [mediaItem.releaseDate?.slice(0, 4) ?? "Unknown year", mediaItem.creator];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-4 sm:gap-6">
        <CoverGallery entry={entry} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Heading className="break-words text-xl font-semibold text-foreground">{title}</Heading>
          {entry.seriesNumber && <p className="text-sm text-surface-foreground">{entry.seriesNumber}</p>}
          <p className="text-sm text-muted-foreground">{facts.filter(Boolean).join(" · ")}</p>
          {mediaItem.genres.length > 0 && (
            <p className="text-sm text-muted-foreground">{mediaItem.genres.join(", ")}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2">{actions}</div>

      {hasImdbData(mediaType) && <ImdbSummary mediaItem={mediaItem} />}
      {mediaItem.overview && (
        <section aria-label="Plot" className="flex flex-col gap-1.5 text-sm">
          <h3 className="font-medium text-surface-foreground">Plot</h3>
          <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{mediaItem.overview}</p>
        </section>
      )}
      {hasCredits(mediaType) && <CreditsSection entryId={entry.id} mediaType={mediaType} />}
      {entry.ownership === "WISHLIST" && entry.wantedFormat && (
        <p className="text-sm text-surface-foreground">
          <span className="font-medium">{formatLabel(mediaType)} you want:</span> {platformName(entry.wantedFormat)}
        </p>
      )}
      {entry.ownership === "OWNED" && <YourCopySection entry={entry} />}
    </div>
  );
}
