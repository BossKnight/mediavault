import { ImdbRating } from "@/features/catalog/imdb-rating";
import type { CatalogEntry } from "@/types/media";

const voteCount = new Intl.NumberFormat("en-US", { notation: "compact" });

/** A movie or TV show's IMDb rating, with a link to its page there. */
export function ImdbSummary({ mediaItem }: Pick<CatalogEntry, "mediaItem">) {
  const { imdbId, imdbRating, imdbVotes } = mediaItem;

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg bg-surface-raised px-4 py-2.5 text-sm">
      {imdbRating === null ? (
        <p className="text-muted-foreground">No IMDb rating yet. Ratings and cast update once a day.</p>
      ) : (
        <p className="text-surface-foreground">
          <ImdbRating rating={imdbRating} className="align-bottom font-semibold" />
          <span className="text-muted-foreground">
            {" "}
            / 10 on IMDb{imdbVotes !== null && ` (${voteCount.format(imdbVotes)} votes)`}
          </span>
        </p>
      )}
      {imdbId && (
        <a
          href={`https://www.imdb.com/title/${imdbId}/`}
          target="_blank"
          rel="noreferrer"
          className="focus-ring rounded font-medium text-accent hover:text-accent-hover"
        >
          View on IMDb
        </a>
      )}
    </div>
  );
}
