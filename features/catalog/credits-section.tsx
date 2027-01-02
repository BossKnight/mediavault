import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { CreatorsTable } from "@/features/catalog/creators-table";
import { CrewTable } from "@/features/catalog/crew-table";
import { PAIRED_LISTS } from "@/features/catalog/details-columns";
import { PersonPhoto } from "@/features/catalog/person-photo";
import { useTitleCredits } from "@/features/catalog/use-title-credits";
import { hasPublisher, type CreatorCorrections, type Credit, type MediaType } from "@/types/media";

interface CreditsSectionProps {
  entryId: string;
  mediaType: MediaType;
  // Comics and manga only: who to name when nobody is credited with a job.
  author?: string | null;
  corrections?: CreatorCorrections;
}

/** A movie or TV show's main cast and crew, or a comic or manga's creators. */
export function CreditsSection({ entryId, mediaType, author, corrections }: CreditsSectionProps) {
  const state = useTitleCredits(entryId);
  const isComic = hasPublisher(mediaType);
  const people = isComic ? "creators" : "cast and crew";

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">Loading {people}...</p>;
  }
  if (state.status === "error") {
    return (
      <ErrorMessage message={`Couldn't load the ${people}.`}>
        <Button variant="secondary" size="sm" onClick={state.reload}>
          Try again
        </Button>
      </ErrorMessage>
    );
  }
  const { cast, crew } = state.data.credits;
  if (isComic) return <CreatorsTable creators={crew} author={author} corrections={corrections} />;
  if (cast.length === 0 && crew.length === 0) return null;
  return (
    <div className={PAIRED_LISTS}>
      {cast.length > 0 && <CastList cast={cast} />}
      <CrewTable crew={crew} />
    </div>
  );
}

function CastList({ cast }: { cast: Credit[] }) {
  return (
    <section aria-label="Cast" className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium text-surface-foreground">Cast</h3>
      <ul className="divide-y divide-border/50 border-y border-border/50">
        {cast.map(({ name, role, photoUrl }) => (
          <li
            key={`${name}-${role}`}
            className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-2 py-2 even:bg-surface-raised/50"
          >
            <PersonPhoto name={name} url={photoUrl ?? null} />
            <span className="min-w-0 break-words font-semibold">{name}</span>
            {role && <span className="min-w-0 break-words">{role}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
