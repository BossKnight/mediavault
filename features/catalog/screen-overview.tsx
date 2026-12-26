import { CreditsSection } from "@/features/catalog/credits-section";
import { DetailsShowcase } from "@/features/catalog/details-showcase";
import type { EntryOverviewProps } from "@/features/catalog/entry-overview";
import { ImdbSummary } from "@/features/catalog/imdb-summary";
import { Fact, PlatformBadges } from "@/features/catalog/showcase-facts";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import { formatDuration } from "@/lib/format-duration";
import { formatReleaseDate } from "@/lib/publication-facts";
import { getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

// TMDB lists every company that put money in, the main ones first.
const SHOWN_STUDIOS = 3;

/** A movie or TV show's details: its backdrop, facts, rating, plot, cast and crew, then the user's own copies. */
export function ScreenOverview({ entry, headingLevel: Heading, actions }: EntryOverviewProps) {
  const { mediaItem, ownership, wantedFormat } = entry;

  return (
    <DetailsShowcase
      entry={entry}
      isPage={Heading === "h1"}
      backdropUrl={mediaItem.screen?.backdropUrl}
      actions={actions}
      heading={<Heading className="min-w-0 break-words text-2xl font-bold text-accent">{getDisplayTitle(entry)}</Heading>}
      facts={<ScreenFacts entry={entry} />}
    >
      <ImdbSummary mediaItem={mediaItem} />
      {mediaItem.overview && (
        <section aria-label="Plot" className="flex flex-col gap-1.5">
          <h3>Plot</h3>
          <p className="whitespace-pre-line text-sm leading-relaxed">{mediaItem.overview}</p>
        </section>
      )}
      <CreditsSection entryId={entry.id} mediaType={mediaItem.mediaType} />
      {ownership === "WISHLIST" && wantedFormat && (
        <p className="text-sm">
          <span className="font-medium">Format you want:</span> {platformName(wantedFormat)}
        </p>
      )}
      {ownership === "OWNED" && <YourCopySection entry={entry} />}
    </DetailsShowcase>
  );
}

/** Leaves out whatever isn't known. */
function ScreenFacts({ entry: { mediaItem, platforms } }: { entry: CatalogEntry }) {
  const { mediaType, releaseDate, genres, screen } = mediaItem;
  const isShow = mediaType === "TV";
  const studios = screen?.studios.slice(0, SHOWN_STUDIOS) ?? [];
  const facts = [
    { label: isShow ? "Premiered" : "Released", value: releaseDate && formatReleaseDate(releaseDate) },
    { label: isShow ? "Episode length" : "Duration", value: screen?.runtimeMinutes && formatDuration(screen.runtimeMinutes) },
    { label: studios.length > 1 ? "Studios" : "Studio", value: studios.join(", ") },
    { label: genres.length > 1 ? "Genres" : "Genre", value: genres.join(", ") },
    { label: "Audience rating", value: screen?.certification },
    { label: "Series", value: screen?.showStatus },
  ];

  return (
    <>
      <PlatformBadges label="Formats you own" platforms={platforms} />
      <dl className="flex flex-col gap-3">
        {facts.map(({ label, value }) => value && <Fact key={label} label={label} value={value} />)}
      </dl>
    </>
  );
}
