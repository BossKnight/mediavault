import { CreditsSection } from "@/features/catalog/credits-section";
import { FACT_COLUMNS } from "@/features/catalog/details-columns";
import { DetailsShowcase } from "@/features/catalog/details-showcase";
import type { EntryOverviewProps } from "@/features/catalog/entry-overview";
import { ImdbSummary } from "@/features/catalog/imdb-summary";
import { Fact, PlatformBadges } from "@/features/catalog/showcase-facts";
import { ShowEpisodes } from "@/features/catalog/show-episodes";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import { formatDuration } from "@/lib/format-duration";
import { formatReleaseDate, languageName } from "@/lib/publication-facts";
import { getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

// TMDB lists every company that put money in, the main ones first.
const SHOWN_STUDIOS = 3;

/** A movie or TV show's details: its backdrop, facts, rating and the user's own copies, then its plot, cast and crew. */
export function ScreenOverview({ entry, headingLevel: Heading, actions }: EntryOverviewProps) {
  const { mediaItem, ownership, wantedFormat } = entry;
  const plot = <StorySection title="Plot" text={mediaItem.overview} />;

  return (
    <DetailsShowcase
      entry={entry}
      isPage={Heading === "h1"}
      backdropUrl={mediaItem.screen?.backdropUrl}
      actions={actions}
      heading={
        <div className="min-w-0 break-words">
          <Heading className="text-2xl font-bold text-accent">{getDisplayTitle(entry)}</Heading>
          {mediaItem.screen?.tagline && <p className="mt-1 text-sm italic">{mediaItem.screen.tagline}</p>}
        </div>
      }
      facts={<ScreenFacts entry={entry} />}
    >
      <ImdbSummary mediaItem={mediaItem} />
      {/* Above the episodes, cast and crew, which load later and would push it down the page. */}
      {ownership === "WISHLIST" && wantedFormat && (
        <p className="text-sm">
          <span className="font-medium">Format you want:</span> {platformName(wantedFormat)}
        </p>
      )}
      {ownership === "OWNED" && <YourCopySection entry={entry} />}
      {mediaItem.mediaType === "TV" ? (
        <>
          <StorySection title="Outline" text={entry.outline} />
          <ShowEpisodes entry={entry} fallback={plot} />
        </>
      ) : (
        plot
      )}
      <CreditsSection entryId={entry.id} mediaType={mediaItem.mediaType} />
    </DetailsShowcase>
  );
}

function StorySection({ title, text }: { title: string; text?: string | null }) {
  if (!text) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h3>{title}</h3>
      <p className="whitespace-pre-line text-sm leading-relaxed">{text}</p>
    </section>
  );
}

/** Leaves out whatever isn't known. */
function ScreenFacts({ entry }: { entry: CatalogEntry }) {
  const { mediaItem, platforms, automaticScreen } = entry;
  const { mediaType, releaseDate, genres, screen } = mediaItem;
  const isShow = mediaType === "TV";
  // Studios the user typed are all shown.
  const studios = screen?.studios.slice(0, automaticScreen?.studios ? undefined : SHOWN_STUDIOS) ?? [];
  const countries = screen?.countries ?? [];
  const originalTitle = screen?.originalTitle === getDisplayTitle(entry) ? null : screen?.originalTitle;
  const facts = [
    { label: "Original title", value: originalTitle },
    { label: isShow ? "Premiered" : "Released", value: releaseDate && formatReleaseDate(releaseDate) },
    { label: isShow ? "Episode length" : "Duration", value: screen?.runtimeMinutes && formatDuration(screen.runtimeMinutes) },
    { label: studios.length > 1 ? "Studios" : "Studio", value: studios.join(", ") },
    { label: genres.length > 1 ? "Genres" : "Genre", value: genres.join(", ") },
    { label: "Language", value: screen?.language && languageName(screen.language) },
    { label: countries.length > 1 ? "Countries" : "Country", value: countries.join(", ") },
    { label: "Audience rating", value: screen?.certification },
    { label: "Series", value: screen?.showStatus },
  ];

  return (
    <>
      <PlatformBadges label="Formats you own" platforms={platforms} />
      <dl className={FACT_COLUMNS}>
        {facts.map(({ label, value }) => value && <Fact key={label} label={label} value={value} />)}
      </dl>
    </>
  );
}
