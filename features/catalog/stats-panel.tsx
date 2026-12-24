import {
  WATCH_STATUS_LABELS,
  getDisplayCoverUrl,
  getDisplayTitle,
  type CatalogEntry,
  type CatalogStats,
  type WatchStatus,
} from "@/types/media";
import { recommendNext } from "@/lib/catalog";
import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { Sparkles } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface StatsPanelProps {
  stats: CatalogStats;
  statusFilter: "ALL" | WatchStatus;
  onStatusFilterChange: (value: "ALL" | WatchStatus) => void;
  entries: CatalogEntry[];
  onSelectRecommendation: (entry: CatalogEntry) => void;
}

/**
 * A compact row of stat tiles, plus a "try next" strip when there's enough
 * rating data to suggest something. Below the sm breakpoint the tiles
 * collapse into a single horizontally scrolling row, so the catalog grid
 * starts higher on the screen; at sm and up they lay out as a regular grid.
 *
 * The four tiles with a matching status filter (Total items, In progress,
 * Completed, In backlog) double as shortcuts into that filter. Avg.
 * rating and the media-type breakdown have nothing to filter into, so they
 * stay plain, non-interactive tiles.
 */
export function StatsPanel({
  stats,
  statusFilter,
  onStatusFilterChange,
  entries,
  onSelectRecommendation,
}: StatsPanelProps) {
  const recommended = recommendNext(entries);

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
        <StatFilterTile
          label="Total items"
          value={stats.total}
          active={statusFilter === "ALL"}
          onClick={() => onStatusFilterChange("ALL")}
        />
        <StatFilterTile
          label={WATCH_STATUS_LABELS.IN_PROGRESS}
          value={stats.byStatus.IN_PROGRESS}
          active={statusFilter === "IN_PROGRESS"}
          onClick={() => onStatusFilterChange("IN_PROGRESS")}
        />
        <StatFilterTile
          label={WATCH_STATUS_LABELS.COMPLETED}
          value={stats.byStatus.COMPLETED}
          active={statusFilter === "COMPLETED"}
          onClick={() => onStatusFilterChange("COMPLETED")}
        />
        <StatFilterTile
          label={WATCH_STATUS_LABELS.PLAN_TO_WATCH}
          value={stats.byStatus.PLAN_TO_WATCH}
          active={statusFilter === "PLAN_TO_WATCH"}
          onClick={() => onStatusFilterChange("PLAN_TO_WATCH")}
        />
        <StatTile
          label="Avg. rating"
          value={stats.averageRating != null ? stats.averageRating.toFixed(1) : "—"}
        />
        <MediaTypeTile byMediaType={stats.byMediaType} />
      </div>

      {recommended.length > 0 && (
        <div className="rounded-card border border-border bg-surface-raised px-4 py-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Try next, based on your ratings
          </div>
          <ul className="flex gap-2">
            {recommended.map((entry) => {
              const title = getDisplayTitle(entry);
              const coverUrl = getDisplayCoverUrl(entry);
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onSelectRecommendation(entry)}
                    title={title}
                    aria-label={title}
                    className="focus-ring relative block h-16 w-11 overflow-hidden rounded transition-transform hover:scale-105"
                  >
                    {coverUrl ? (
                      <EntryCoverImage entry={entry} sizes="44px" className="object-cover" />
                    ) : (
                      <CoverArt
                        id={entry.mediaItem.id}
                        title={title}
                        mediaType={entry.mediaItem.mediaType}
                        size="small"
                        className="h-full w-full"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

const TILE_SHAPE = "min-w-[7.5rem] shrink-0 rounded-card p-3 sm:min-w-0 sm:shrink sm:p-4";

interface StatTileProps {
  label: string;
  value: string | number;
}

/** A plain, non-interactive stat with nothing behind it to click into. */
function StatTile({ label, value }: StatTileProps) {
  return (
    <div className={cn(TILE_SHAPE, "border border-transparent")}>
      <p className="text-2xl font-semibold text-surface-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

const MEDIA_TYPE_TILE_ROWS: { type: keyof CatalogStats["byMediaType"]; label: string }[] = [
  { type: "MOVIE", label: "Movies" },
  { type: "TV", label: "TV shows" },
  { type: "GAME", label: "Games" },
  { type: "BOOK", label: "Books" },
];

/** Per-type counts as labelled rows, rather than one "3 / 2 / 1 / 0" string. */
function MediaTypeTile({ byMediaType }: { byMediaType: CatalogStats["byMediaType"] }) {
  return (
    <dl className={cn(TILE_SHAPE, "grid grid-cols-2 gap-x-3 gap-y-0.5 border border-transparent text-xs")}>
      {MEDIA_TYPE_TILE_ROWS.map(({ type, label }) => (
        <div key={type} className="flex items-baseline justify-between gap-1">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold text-surface-foreground">{byMediaType[type]}</dd>
        </div>
      ))}
    </dl>
  );
}

interface StatFilterTileProps {
  label: string;
  value: number;
  active: boolean;
  onClick: () => void;
}

/** A stat that also acts as a shortcut into the matching status filter. */
function StatFilterTile({ label, value, active, onClick }: StatFilterTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        TILE_SHAPE,
        "focus-ring border text-left transition-colors",
        active
          ? "border-accent bg-accent-muted"
          : "border-border bg-surface hover:border-muted-foreground",
      )}
    >
      <p className={cn("text-2xl font-semibold", active ? "text-accent" : "text-surface-foreground")}>
        {value}
      </p>
      <p className={cn("mt-1 text-xs", active ? "text-accent-muted-foreground" : "text-muted-foreground")}>
        {label}
      </p>
    </button>
  );
}
