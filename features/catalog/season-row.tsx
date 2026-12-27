import dynamic from "next/dynamic";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "@/components/ui/icons";
import { SeasonEpisodes } from "@/features/catalog/season-episodes";
import { useEditWindow } from "@/features/catalog/use-edit-window";
import { YourRating } from "@/features/catalog/your-rating";
import { cn } from "@/lib/utils";
import type { CatalogEntry, ShowSeason } from "@/types/media";

// Reading doesn't need the form, and the vault's first load has no room for it.
const loadEditDialog = () => import("@/features/catalog/season-edit-dialog");
const SeasonEditDialog = dynamic(() => loadEditDialog().then((mod) => mod.SeasonEditDialog), { ssr: false });

interface SeasonRowProps {
  entry: CatalogEntry;
  season: ShowSeason;
  // Every season, which the edit window moves through.
  seasons: ShowSeason[];
  isOwned: boolean;
  onEdited: () => void;
}

/** One season, which opens to its poster, plot and episodes. */
export function SeasonRow({ entry, season, seasons, isOwned, onEdited }: SeasonRowProps) {
  const [open, setOpen] = useState(false);
  const { isOpen: isEditing, open: startEditing, close: stopEditing, buttonRef: editButtonRef } = useEditWindow();
  const { name, airDate, episodeCount, rating } = season;
  const summary = [airDate?.slice(0, 4), `${episodeCount} ${episodeCount === 1 ? "episode" : "episodes"}`];
  const preloadEditing = () => void loadEditDialog();

  function finishEditing() {
    stopEditing();
    onEdited();
  }

  return (
    <li>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="focus-ring flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded px-2 py-2 text-left transition-colors hover:bg-surface-raised"
        >
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
            <span className="min-w-0 break-words font-semibold">{name}</span>{" "}
            <span className="text-xs text-muted-foreground">{summary.filter(Boolean).join(" · ")}</span>
          </span>{" "}
          <YourRating rating={rating} /> {isOwned && <Badge tone="success">Owned</Badge>}
        </button>
        <Button
          ref={editButtonRef}
          variant="ghost"
          size="sm"
          aria-label={`Edit ${name}`}
          onPointerEnter={preloadEditing}
          onFocus={preloadEditing}
          onClick={startEditing}
        >
          Edit
        </Button>
      </div>
      {open && <SeasonContents entry={entry} season={season} />}
      {isEditing && (
        <SeasonEditDialog
          entry={entry}
          season={season}
          seasons={seasons}
          onSaved={finishEditing}
          onClose={stopEditing}
        />
      )}
    </li>
  );
}

function SeasonContents({ entry, season }: Pick<SeasonRowProps, "entry" | "season">) {
  const { name, overview, posterUrl } = season;

  return (
    <div className="flex flex-col gap-2 pb-3 pl-4 sm:pl-8">
      {(posterUrl || overview) && (
        <div className="flex items-start gap-3 px-2">
          {posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- the user's own link can be on any site
            <img src={posterUrl} alt="" loading="lazy" className="aspect-[2/3] w-20 shrink-0 rounded-md object-cover" />
          )}
          {overview && <p className="min-w-0 whitespace-pre-line leading-relaxed">{overview}</p>}
        </div>
      )}
      <SeasonEpisodes entry={entry} seasonId={season.id} seasonName={name} />
    </div>
  );
}
