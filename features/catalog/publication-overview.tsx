import { CharacterList } from "@/features/catalog/character-list";
import { CreditsSection } from "@/features/catalog/credits-section";
import { DetailsShowcase } from "@/features/catalog/details-showcase";
import type { EntryOverviewProps } from "@/features/catalog/entry-overview";
import { KeyFacts } from "@/features/catalog/key-facts";
import { PublicationFacts } from "@/features/catalog/publication-facts";
import { useReleasedVolumes } from "@/features/catalog/use-released-volumes";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import { publicationHeading } from "@/lib/publication-facts";
import { cn } from "@/lib/utils";
import { ownedVolumes } from "@/lib/volumes";
import { getDisplayTitle, type CatalogEntry } from "@/types/media";

/** A comic or manga's details: how it was published, its plot and creators, then the user's own. */
export function PublicationOverview({ entry, headingLevel, actions }: EntryOverviewProps) {
  const { mediaItem, ownership, wantedFormat } = entry;
  const releasedVolumes = useReleasedVolumes(mediaItem);
  const characters = mediaItem.comic?.characters ?? [];
  const isPage = headingLevel === "h1";

  return (
    <DetailsShowcase
      entry={entry}
      isPage={isPage}
      actions={actions}
      heading={<PublicationTitle entry={entry} headingLevel={headingLevel} volumeCount={releasedVolumes?.length} />}
      facts={<PublicationFacts entry={entry} volumeCount={releasedVolumes?.length} />}
    >
      {mediaItem.overview && (
        <p className="whitespace-pre-line text-sm leading-relaxed">{mediaItem.overview}</p>
      )}
      <KeyFacts keyReasons={mediaItem.keyReasons} />
      <div className={cn("grid items-start gap-5", isPage && characters.length > 0 && "lg:grid-cols-2")}>
        <CreditsSection
          entryId={entry.id}
          mediaType={mediaItem.mediaType}
          author={mediaItem.creator}
          corrections={entry.creatorsOverride}
        />
        <CharacterList characters={characters} />
      </div>
      {ownership === "WISHLIST" && wantedFormat && (
        <p className="text-sm">
          <span className="font-medium">Format you want:</span> {wantedFormat}
        </p>
      )}
      {ownership === "OWNED" && <YourCopySection entry={entry} releasedVolumes={releasedVolumes} />}
    </DetailsShowcase>
  );
}

interface PublicationTitleProps {
  entry: CatalogEntry;
  headingLevel: "h1" | "h2";
  volumeCount: number | undefined;
}

function PublicationTitle({ entry, headingLevel: Heading, volumeCount }: PublicationTitleProps) {
  const { name, startYear, badge, subtitle } = publicationHeading(getDisplayTitle(entry), entry.mediaItem.comic);
  // The cover shown is the first copy's.
  const variantName = entry.copies[0]?.variantName;
  const ownedCount = ownedVolumes(entry.copies).length;
  const volumesOwned = ownedCount > 0 && volumeCount ? `${ownedCount} of ${volumeCount}` : null;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Heading className="break-words text-2xl font-bold text-accent">
        {name}
        {startYear && (
          <>
            {" "}
            <span className="text-lg">({startYear})</span>
          </>
        )}
        {(badge ?? volumesOwned) && (
          <>
            {" "}
            <span className="inline-block whitespace-nowrap rounded-md bg-accent px-2 py-0.5 align-middle text-base text-accent-foreground">
              {badge ?? volumesOwned}
            </span>
            {!badge && (
              <>
                {" "}
                <span className="sr-only">volumes owned</span>
              </>
            )}
          </>
        )}
      </Heading>
      {subtitle && <p className="font-medium">{subtitle}</p>}
      {variantName && <p className="break-words text-sm font-medium">{variantName}</p>}
    </div>
  );
}
