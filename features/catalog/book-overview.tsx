import { CoverGallery } from "@/features/catalog/cover-gallery";
import type { EntryOverviewProps } from "@/features/catalog/entry-overview";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import { getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

/** A book's details, then the user's own copies. */
export function BookOverview({ entry, headingLevel: Heading, actions }: EntryOverviewProps) {
  const { mediaItem } = entry;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-4 sm:gap-6">
        <CoverGallery entry={entry} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Heading className="break-words text-xl font-semibold text-foreground">{getDisplayTitle(entry)}</Heading>
          {mediaItem.subtitle && <p className="break-words text-base text-surface-foreground">{mediaItem.subtitle}</p>}
          {entry.seriesNumber && <p className="text-sm text-surface-foreground">{entry.seriesNumber}</p>}
          <BookFacts entry={entry} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2">{actions}</div>

      {mediaItem.overview && (
        <section aria-label="Plot" className="flex flex-col gap-1.5 text-sm">
          <h3 className="font-medium text-surface-foreground">Plot</h3>
          <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{mediaItem.overview}</p>
        </section>
      )}
      {entry.ownership === "WISHLIST" && entry.wantedFormat && (
        <p className="text-sm text-surface-foreground">
          <span className="font-medium">Format you want:</span> {platformName(entry.wantedFormat)}
        </p>
      )}
      {entry.ownership === "OWNED" && <YourCopySection entry={entry} />}
    </div>
  );
}

function BookFacts({ entry: { mediaItem, illustrators = [], shortGenres = [] } }: { entry: CatalogEntry }) {
  const authors = mediaItem.authors?.join(", ");
  const lines = [
    [mediaItem.releaseDate?.slice(0, 4) ?? "Unknown year", authors].filter(Boolean).join(" · "),
    illustrators.length > 0 && `Illustrated by ${illustrators.join(", ")}`,
    shortGenres.join(", "),
    mediaItem.genres.length > 0 && `Subjects: ${mediaItem.genres.join(", ")}`,
  ].filter(Boolean);

  return lines.map((line) => (
    <p key={String(line)} className="break-words text-sm text-muted-foreground">
      {line}
    </p>
  ));
}
