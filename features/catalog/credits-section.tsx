import { useTitleCredits } from "@/features/catalog/use-title-credits";
import type { Credit, MediaType } from "@/types/media";

/**
 * A movie or TV show's main cast and crew, or a comic's creators. Sits below the dialog's form, so
 * that nothing being tapped moves when it finishes loading.
 */
export function CreditsSection({ entryId, mediaType }: { entryId: string; mediaType: MediaType }) {
  const state = useTitleCredits(entryId);
  const isComic = mediaType === "COMIC";
  const people = isComic ? "creators" : "cast and crew";

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">Loading {people}...</p>;
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-danger">
        Couldn&apos;t load the {people}. Close this and open it again to retry.
      </p>
    );
  }
  const { cast, crew } = state.credits;
  return (
    <>
      {cast.length > 0 && <CreditList title="Cast" credits={cast} />}
      {crew.length > 0 && <CreditList title={isComic ? "Creators" : "Crew"} credits={crew} />}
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
