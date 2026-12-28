import { FACT_COLUMNS } from "@/features/catalog/details-columns";
import { DetailsShowcase } from "@/features/catalog/details-showcase";
import type { EntryOverviewProps } from "@/features/catalog/entry-overview";
import { Fact, PlatformBadges } from "@/features/catalog/showcase-facts";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import { formatReleaseDate } from "@/lib/publication-facts";
import { getDisplayTitle, platformName, type CatalogEntry, type PlatformScore } from "@/types/media";

/** A game's details: its platforms, release and makers, its plot, then the user's own copies. */
export function GameOverview({ entry, headingLevel: Heading, actions }: EntryOverviewProps) {
  const { mediaItem, ownership, wantedFormat } = entry;

  return (
    <DetailsShowcase
      entry={entry}
      isPage={Heading === "h1"}
      actions={actions}
      heading={
        <div className="flex min-w-0 flex-col gap-1">
          <Heading className="break-words text-2xl font-bold text-accent">{getDisplayTitle(entry)}</Heading>
          {entry.seriesNumber && <p className="font-medium">{entry.seriesNumber}</p>}
        </div>
      }
      facts={<GameFacts entry={entry} />}
    >
      {mediaItem.overview && (
        <p className="whitespace-pre-line border-t border-border pt-5 text-sm leading-relaxed">{mediaItem.overview}</p>
      )}
      {ownership === "WISHLIST" && wantedFormat && (
        <p className="text-sm">
          <span className="font-medium">Platform you want:</span> {platformName(wantedFormat)}
        </p>
      )}
      {ownership === "OWNED" && <YourCopySection entry={entry} />}
    </DetailsShowcase>
  );
}

/** "97 out of 100", or each platform's own when the user has the game on several. Null when there are none. */
function describeScores(scores: PlatformScore[], overallScore: number | null): string | null {
  const [first] = scores;
  if (!first) return overallScore === null ? null : `${overallScore} out of 100 overall`;
  if (scores.length === 1) return `${first.score} out of 100`;
  return scores.map(({ platform, score }) => `${score} on ${platformName(platform)}`).join(", ");
}

/** Leaves out whatever isn't known. */
function GameFacts({ entry: { mediaItem, platforms } }: { entry: CatalogEntry }) {
  const { releaseDate, genres, publisher, creator: developer, esrbRating } = mediaItem;
  const metacritic = describeScores(mediaItem.metacriticScores ?? [], mediaItem.overallMetacriticScore ?? null);

  return (
    <>
      <PlatformBadges label="Platforms you own" platforms={platforms} />
      {(releaseDate || genres.length > 0) && (
        <div className="flex flex-col gap-0.5">
          {releaseDate && <p className="text-lg font-bold">{formatReleaseDate(releaseDate)}</p>}
          {genres.length > 0 && <p>{genres.join(", ")}</p>}
        </div>
      )}
      {(publisher || developer || esrbRating || metacritic) && (
        <dl className={FACT_COLUMNS}>
          {publisher && <Fact label="Publisher" value={publisher} />}
          {developer && <Fact label="Developer" value={developer} />}
          {esrbRating && <Fact label="ESRB rating" value={esrbRating} />}
          {metacritic && <Fact label="Metacritic" value={metacritic} />}
        </dl>
      )}
    </>
  );
}
