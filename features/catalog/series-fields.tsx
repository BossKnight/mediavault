import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { CatalogEntry, MediaType } from "@/types/media";

interface SeriesFieldsProps {
  entry: CatalogEntry;
  series: string;
  position: string;
  onSeriesChange: (value: string) => void;
  onPositionChange: (value: string) => void;
}

// What the list calls the titles of each type that sorts by series.
const SERIES_TITLES: Partial<Record<MediaType, { one: string; many: string }>> = {
  MOVIE: { one: "movie", many: "movies" },
  GAME: { one: "game", many: "games" },
  BOOK: { one: "book", many: "books" },
};

export const hasSeries = (mediaType: MediaType) => mediaType in SERIES_TITLES;

const onlyDigits = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 3);

/** The series a movie, book or game sorts with and its place there, for when the automatic ones are wrong. */
export function SeriesFields({ entry, series, position, onSeriesChange, onPositionChange }: SeriesFieldsProps) {
  const { mediaType } = entry.mediaItem;
  const titles = SERIES_TITLES[mediaType];
  // Books follow their numbers or typed series, not release dates.
  const isByRelease = mediaType === "MOVIE" || mediaType === "GAME";
  const automatic = entry.mediaItem.seriesName ?? "";
  // Like the title and cover, open only when there's a correction to manage.
  const [open, setOpen] = useState(() => entry.seriesOverride !== null || entry.seriesPosition !== null);

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="focus-ring self-start rounded text-xs font-medium text-accent hover:text-accent-hover"
      >
        {open ? "Hide series editing" : "Sorted with the wrong series? Fix it"}
      </button>

      {open && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 text-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-surface-foreground">Series</span>
              <Input
                value={series}
                onChange={(event) => onSeriesChange(event.target.value)}
                placeholder="Not in a series"
                maxLength={200}
                aria-describedby={isByRelease ? "series-name-hint" : undefined}
              />
            </label>
            {isByRelease && (
              <span id="series-name-hint" className="text-xs text-muted-foreground">
                End it with (Reboot) or (Remake) to list the {titles?.one} after the originals.
              </span>
            )}
            {series.trim() !== automatic && (
              <button
                type="button"
                onClick={() => onSeriesChange(automatic)}
                className="focus-ring self-start rounded text-left text-xs text-muted-foreground hover:text-foreground"
              >
                {automatic ? `Reset to “${automatic}”` : "Reset to no series"}
              </button>
            )}
          </div>
          <div className="flex flex-col gap-1.5 text-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-surface-foreground">Place in the series</span>
              <Input
                inputMode="numeric"
                value={position}
                onChange={(event) => onPositionChange(onlyDigits(event.target.value))}
                placeholder={isByRelease ? "Release order" : "Automatic"}
                disabled={!series.trim()}
                aria-describedby="series-place-hint"
              />
            </label>
            <span id="series-place-hint" className="text-xs text-muted-foreground">
              Counts the {titles?.many} on this list. 1 is first.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
