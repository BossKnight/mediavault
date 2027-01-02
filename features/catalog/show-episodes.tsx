import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { SeasonRow } from "@/features/catalog/season-row";
import { useApiData } from "@/features/catalog/use-api-data";
import { describeSeasons } from "@/lib/seasons";
import type { CatalogEntry, ShowSeason } from "@/types/media";

interface ShowEpisodesProps {
  entry: CatalogEntry;
  // What to show while no episodes are known.
  fallback: ReactNode;
}

/** A TV show's seasons, each opening to its episodes. */
export function ShowEpisodes({ entry, fallback }: ShowEpisodesProps) {
  const { id, mediaItem, ownedSeasons, completeSeries } = entry;
  // A refreshed title may have new episodes.
  const state = useApiData<{ seasons: ShowSeason[] }>(`/api/catalog/${id}/seasons`, mediaItem);

  if (state.status === "loading") return <p className="text-sm text-muted-foreground">Loading episodes...</p>;
  if (state.status === "error") {
    return (
      <>
        <ErrorMessage message="Couldn't load the episodes.">
          <Button variant="secondary" size="sm" onClick={state.reload}>
            Try again
          </Button>
        </ErrorMessage>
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
            key={season.id}
            entry={entry}
            season={season}
            seasons={seasons}
            isOwned={isOwned(season.number)}
            onEdited={state.reload}
          />
        ))}
      </ul>
    </section>
  );
}
