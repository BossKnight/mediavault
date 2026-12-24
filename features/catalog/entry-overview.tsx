import type { ReactNode } from "react";
import { CoverArt } from "@/features/catalog/cover-art";
import { CreditsSection } from "@/features/catalog/credits-section";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { ImdbSummary } from "@/features/catalog/imdb-summary";
import { KeyFacts } from "@/features/catalog/key-facts";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import {
  getDisplayCoverUrl,
  getDisplayTitle,
  hasCredits,
  hasImdbData,
  type CatalogEntry,
} from "@/types/media";

interface EntryOverviewProps {
  entry: CatalogEntry;
  // The page's own heading, or one inside the vault's details pane.
  headingLevel: "h1" | "h2";
  // Buttons under the cover and title.
  actions: ReactNode;
}

/** Everything known about an entry, to read: the title's details, then the user's own. */
export function EntryOverview({ entry, headingLevel: Heading, actions }: EntryOverviewProps) {
  const { mediaItem } = entry;
  const { mediaType, comic } = mediaItem;
  const title = getDisplayTitle(entry);
  const facts = [mediaItem.releaseDate?.slice(0, 4) ?? "Unknown year", comic?.publisher, mediaItem.creator];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-4 sm:gap-6">
        <div className="relative aspect-[2/3] w-28 shrink-0 self-start overflow-hidden rounded-lg bg-surface-raised sm:w-36">
          {getDisplayCoverUrl(entry) ? (
            <EntryCoverImage entry={entry} sizes="(min-width: 640px) 144px, 112px" className="object-cover" priority />
          ) : (
            <CoverArt id={mediaItem.id} title={title} mediaType={mediaType} className="h-full w-full" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Heading className="break-words text-xl font-semibold text-foreground">{title}</Heading>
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
      <KeyFacts keyReasons={mediaItem.keyReasons} />
      {hasCredits(mediaType) && <CreditsSection entryId={entry.id} mediaType={mediaType} />}
      {entry.ownership === "OWNED" && <YourCopySection entry={entry} />}
    </div>
  );
}
