import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { ImdbRating } from "@/features/catalog/imdb-rating";
import { ROW_STATES, ROW_TITLE, SELECTED_EDGE } from "@/features/catalog/row-styles";
import { describeSeasons } from "@/lib/seasons";
import { cn } from "@/lib/utils";
import { getDisplayCoverUrl, getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

// Books can carry six subjects, which would swamp the row.
const MAX_VISIBLE_GENRES = 3;

// Under the title instead on small screens, and where the details pane narrows the list.
export const GENRE_COLUMN = "hidden lg:table-cell xl:group-data-[pane]/vault:hidden 3xl:group-data-[pane]/vault:table-cell";

interface CatalogListRowProps {
  entry: CatalogEntry;
  onSelect: (entry: CatalogEntry) => void;
  showPlatform: boolean;
  showAuthor: boolean;
  // The heading above names the author already.
  isUnderAuthor: boolean;
  showPublisher: boolean;
  showVolumes: boolean;
  showImdbRating: boolean;
  highlighted: boolean;
  selected: boolean;
}

/** One title in the list. */
export function CatalogListRow({
  entry,
  onSelect,
  showPlatform,
  showAuthor,
  isUnderAuthor,
  showPublisher,
  showVolumes,
  showImdbRating,
  highlighted,
  selected,
}: CatalogListRowProps) {
  const { mediaItem } = entry;
  const title = getDisplayTitle(entry);
  const year = mediaItem.releaseDate?.slice(0, 4) ?? null;
  // Books' saved subjects run to things like "Horror tales", so they show the short genres that filters use.
  const genres = (entry.shortGenres ?? mediaItem.genres).slice(0, MAX_VISIBLE_GENRES).join(", ");
  const author = mediaItem.author?.name;
  const publisher = mediaItem.comic?.publisher;
  const seasons = mediaItem.mediaType !== "TV" ? "" : entry.completeSeries ? "Complete" : describeSeasons(entry.ownedSeasons);
  const isWanted = entry.ownership === "WISHLIST";
  const platforms = isWanted ? (entry.wantedFormat ? [entry.wantedFormat] : []) : entry.platforms;
  // Phones have no room for every column, so these sit under the title.
  const subline = [
    entry.seriesNumber,
    showAuthor && !isUnderAuthor && author,
    year,
    showVolumes && entry.volumeRuns && `Vol. ${entry.volumeRuns}`,
    showPublisher && publisher,
    genres,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <tr
      data-entry-id={entry.id}
      onClick={() => onSelect(entry)}
      className={cn(
        ROW_STATES,
        (highlighted || selected) && "bg-accent-muted hover:bg-accent-muted",
      )}
    >
      <td className={cn("py-2 pl-4", selected && SELECTED_EDGE)}>
        <div className="relative h-[60px] w-10 overflow-hidden rounded bg-surface-raised">
          {getDisplayCoverUrl(entry) ? (
            <EntryCoverImage entry={entry} sizes="40px" className={mediaItem.mediaType === "GAME" ? "object-contain" : "object-cover"} />
          ) : (
            <CoverArt
              id={mediaItem.id}
              title={title}
              mediaType={mediaItem.mediaType}
              size="small"
              className="h-full w-full"
            />
          )}
        </div>
      </td>
      <td className="px-4 py-2">
        <button
          type="button"
          onClick={(event) => {
            // The row's own click handler opens it too.
            event.stopPropagation();
            onSelect(entry);
          }}
          aria-current={selected || undefined}
          className={ROW_TITLE}
        >
          {title}
        </button>
        {entry.seriesNumber && <p className="mt-0.5 text-xs text-surface-foreground max-sm:hidden">{entry.seriesNumber}</p>}
        {subline && (
          <p className={cn("mt-0.5 text-xs text-muted-foreground sm:hidden", showPublisher ? "line-clamp-2" : "line-clamp-1")}>
            {subline}
          </p>
        )}
        {genres && (
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground max-sm:hidden lg:hidden xl:group-data-[pane]/vault:block 3xl:group-data-[pane]/vault:hidden">{genres}</p>
        )}
        {showPlatform && (platforms.length > 0 || seasons) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 sm:hidden">
            <PlatformChips platforms={platforms} isWanted={isWanted} />
            {seasons && <span className="text-xs text-muted-foreground">{seasons}</span>}
          </div>
        )}
      </td>
      {showAuthor && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {author || <span className="sr-only">Unknown</span>}
        </td>
      )}
      <td className="hidden whitespace-nowrap px-4 py-2 tabular-nums text-muted-foreground sm:table-cell">
        {year ?? <span className="sr-only">Unknown</span>}
      </td>
      {showImdbRating && (
        <td className="px-4 py-2 text-surface-foreground">
          {mediaItem.imdbRating === null ? (
            <span className="sr-only">Not rated</span>
          ) : (
            <ImdbRating rating={mediaItem.imdbRating} className="flex tabular-nums" />
          )}
        </td>
      )}
      <td className={cn("px-4 py-2 text-muted-foreground", GENRE_COLUMN)}>
        {genres || <span className="sr-only">None</span>}
      </td>
      {showPublisher && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {publisher || <span className="sr-only">Unknown</span>}
        </td>
      )}
      {showVolumes && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {entry.volumeRuns || <span className="sr-only">None recorded</span>}
        </td>
      )}
      {showPlatform && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {platforms.length > 0 ? <PlatformChips platforms={platforms} /> : <span className="sr-only">None</span>}
          {seasons && <p className="mt-1 text-xs">{seasons}</p>}
        </td>
      )}
    </tr>
  );
}

/** Each format or platform on its own, so a name never breaks across lines. */
function PlatformChips({ platforms, isWanted = false }: { platforms: string[]; isWanted?: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      {platforms.map((platform, index) => (
        <span
          key={platform}
          className="whitespace-nowrap rounded border border-border/40 px-1.5 text-xs font-medium text-surface-foreground sm:py-0.5"
        >
          {index > 0 && <span className="sr-only">, </span>}
          {isWanted && "Want "}
          {platformName(platform)}
        </span>
      ))}
    </span>
  );
}
