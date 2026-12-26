import { Badge } from "@/components/ui/badge";
import { DetailsShowcase } from "@/features/catalog/details-showcase";
import type { EntryOverviewProps } from "@/features/catalog/entry-overview";
import { YourCopySection } from "@/features/catalog/your-copy-section";
import { formatReleaseDate } from "@/lib/publication-facts";
import { getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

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

/** Leaves out whatever isn't known. */
function GameFacts({ entry: { mediaItem, platforms } }: { entry: CatalogEntry }) {
  const { releaseDate, genres, publisher, creator: developer, esrbRating, metacriticScore } = mediaItem;
  const hasScore = typeof metacriticScore === "number";

  return (
    <>
      {platforms.length > 0 && (
        <ul aria-label="Platforms you own" className="flex flex-wrap gap-1.5">
          {platforms.map((platform) => (
            <li key={platform}>
              <Badge tone="accent" className="rounded-md text-sm font-semibold">
                {platformName(platform)}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {(releaseDate || genres.length > 0) && (
        <div className="flex flex-col gap-0.5">
          {releaseDate && <p className="text-lg font-bold">{formatReleaseDate(releaseDate)}</p>}
          {genres.length > 0 && <p>{genres.join(", ")}</p>}
        </div>
      )}
      {(publisher || developer || esrbRating || hasScore) && (
        <dl className="flex flex-col gap-3">
          {publisher && <Fact label="Publisher" value={publisher} />}
          {developer && <Fact label="Developer" value={developer} />}
          {esrbRating && <Fact label="ESRB rating" value={esrbRating} />}
          {hasScore && <Fact label="Metacritic" value={`${metacriticScore} out of 100`} />}
        </dl>
      )}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="break-words text-base">{value}</dd>
    </div>
  );
}
