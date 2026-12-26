import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { CatalogEntry, MediaType } from "@/types/media";

interface SeriesFieldsProps {
  entry: CatalogEntry;
  series: string;
  position: string;
  onSeriesChange: (value: string) => void;
  onPositionChange: (value: string) => void;
  // Whether the fields wait behind a button until there is a correction to manage.
  collapsible?: boolean;
}

const TITLES_COUNTED: Partial<Record<MediaType, string>> = {
  MOVIE: "movies",
  TV: "shows",
  GAME: "games",
  BOOK: "books",
  COMIC: "comics",
};

/** Whether the user can correct the series that titles of this type sort with. */
export const hasSeriesFields = (mediaType: MediaType) => mediaType in TITLES_COUNTED;

// The types that list a series typed with (Remake) after the originals.
const REMAKES_LAST: Partial<Record<MediaType, string>> = { MOVIE: "movie", GAME: "game" };

const AUTOMATIC_ORDER: Partial<Record<MediaType, string>> = { BOOK: "Automatic", COMIC: "Issue order" };

const onlyDigits = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 3);

/** The series a title sorts with and its place there, for when the automatic ones are wrong. */
export function SeriesFields({
  entry,
  series,
  position,
  onSeriesChange,
  onPositionChange,
  collapsible = true,
}: SeriesFieldsProps) {
  const { mediaType } = entry.mediaItem;
  const remakeTitle = REMAKES_LAST[mediaType];
  const nameHint = remakeTitle
    ? `End it with (Reboot) or (Remake) to list the ${remakeTitle} after the originals.`
    : mediaType === "COMIC" && "Add the start year, such as (2018), to tell apart series that share a name.";
  const automatic = entry.mediaItem.seriesName ?? "";
  // Like the title and cover, open only when there's a correction to manage.
  const [open, setOpen] = useState(() => entry.seriesOverride !== null || entry.seriesPosition !== null);

  return (
    <div className="flex flex-col gap-2">
      {collapsible && (
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          className="focus-ring self-start rounded text-xs font-medium text-accent hover:text-accent-hover"
        >
          {open ? "Hide series editing" : "Sorted with the wrong series? Fix it"}
        </button>
      )}

      {(open || !collapsible) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 text-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-surface-foreground">Series</span>
              <Input
                value={series}
                onChange={(event) => onSeriesChange(event.target.value)}
                placeholder="Not in a series"
                maxLength={200}
                aria-describedby={nameHint ? "series-name-hint" : undefined}
              />
            </label>
            {nameHint && (
              <span id="series-name-hint" className="text-xs text-muted-foreground">
                {nameHint}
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
                placeholder={AUTOMATIC_ORDER[mediaType] ?? "Release order"}
                disabled={!series.trim()}
                aria-describedby="series-place-hint"
              />
            </label>
            <span id="series-place-hint" className="text-xs text-muted-foreground">
              Counts the {TITLES_COUNTED[mediaType]} on this list. 1 is first.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
