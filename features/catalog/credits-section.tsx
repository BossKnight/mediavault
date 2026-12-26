import { CreatorsTable } from "@/features/catalog/creators-table";
import { useTitleCredits } from "@/features/catalog/use-title-credits";
import { hasPublisher, type Credit, type MediaType } from "@/types/media";

interface CreditsSectionProps {
  entryId: string;
  mediaType: MediaType;
  // Comics and manga only: who to name when nobody is credited with a job.
  author?: string | null;
}

/** A movie or TV show's main cast and crew, or a comic or manga's creators. */
export function CreditsSection({ entryId, mediaType, author }: CreditsSectionProps) {
  const state = useTitleCredits(entryId);
  const isComic = hasPublisher(mediaType);
  const people = isComic ? "creators" : "cast and crew";

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">Loading {people}...</p>;
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-danger">
        Couldn&apos;t load the {people}. Reload the page to try again.
      </p>
    );
  }
  const { cast, crew } = state.credits;
  if (isComic) return <CreatorsTable creators={crew} author={author} />;
  return (
    <>
      {cast.length > 0 && <CreditList title="Cast" credits={cast} />}
      {crew.length > 0 && <CreditList title="Crew" credits={crew} />}
    </>
  );
}

function CreditList({ title, credits }: { title: string; credits: Credit[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1.5 text-sm">
      <h3 className="font-medium text-surface-foreground">{title}</h3>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
        {credits.map(({ name, role }) => (
          <li key={`${name}-${role}`} className="min-w-0 break-words">
            <span className="text-surface-foreground">{name}</span>
            {role && <span className="block text-xs text-muted-foreground">{role}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
