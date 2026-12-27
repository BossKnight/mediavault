import { type ReactNode, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ChevronDown } from "@/components/ui/icons";
import { SeasonEpisodes } from "@/features/catalog/season-episodes";
import { useApiData } from "@/features/catalog/use-api-data";
import { describeSeasons } from "@/lib/seasons";
import { cn } from "@/lib/utils";
import type { CatalogEntry, ShowSeason } from "@/types/media";

interface ShowEpisodesProps {
  entry: CatalogEntry;
  // What to show while no episodes are known.
  fallback: ReactNode;
}

/** A TV show's seasons, each opening to its episodes. */
export function ShowEpisodes({ entry, fallback }: ShowEpisodesProps) {
  const { id, mediaItem, ownedSeasons, completeSeries } = entry;
  const seasonsUrl = `/api/catalog/${id}/seasons`;
  // A refreshed title may have new episodes.
  const state = useApiData<{ seasons: ShowSeason[] }>(seasonsUrl, mediaItem);

  if (state.status === "loading") return <p className="text-sm text-muted-foreground">Loading episodes...</p>;
  if (state.status === "error") {
    return (
      <>
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t load the episodes. Reload the page to try again.
        </p>
        {fallback}
      </>
    );
  }
  const { seasons } = state.data;
  if (seasons.length === 0) return fallback;

  const owned = completeSeries ? "the complete series" : describeSeasons(ownedSeasons).toLowerCase();
  // Specials are rarely part of a set sold as complete.
  const isOwned = (number: number) => ownedSeasons.includes(number) || (completeSeries && number > 0);
  return (
    <section aria-label="Episodes" className="flex flex-col gap-2">
      <h3>Episodes</h3>
      {owned && <p className="text-sm text-muted-foreground">You own {owned}</p>}
      <ul className="divide-y divide-border/50 border-y border-border/50 text-sm">
        {seasons.map((season) => (
          <SeasonRow
            key={season.number}
            season={season}
            isOwned={isOwned(season.number)}
            episodesUrl={`${seasonsUrl}/${season.number}`}
            version={mediaItem}
          />
        ))}
      </ul>
    </section>
  );
}

interface SeasonRowProps {
  season: ShowSeason;
  isOwned: boolean;
  episodesUrl: string;
  version: unknown;
}

function SeasonRow({ season, isOwned, episodesUrl, version }: SeasonRowProps) {
  const [open, setOpen] = useState(false);
  const { name, airDate, episodeCount, overview } = season;
  const summary = [airDate?.slice(0, 4), `${episodeCount} ${episodeCount === 1 ? "episode" : "episodes"}`];

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="focus-ring flex min-h-11 w-full items-center gap-2 rounded px-2 py-2 text-left transition-colors hover:bg-surface-raised"
      >
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          <span className="min-w-0 break-words font-semibold">{name}</span>{" "}
          <span className="text-xs text-muted-foreground">{summary.filter(Boolean).join(" · ")}</span>
        </span>{" "}
        {isOwned && <Badge tone="success">Owned</Badge>}
      </button>
      {open && (
        <div className="flex flex-col gap-2 pb-3 pl-4 sm:pl-8">
          {overview && <p className="px-2 leading-relaxed">{overview}</p>}
          <SeasonEpisodes seasonName={name} url={episodesUrl} version={version} />
        </div>
      )}
    </li>
  );
}
