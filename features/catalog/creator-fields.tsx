import { isSameList } from "@/features/catalog/book-fields";
import { CorrectedList } from "@/features/catalog/corrected-list";
import { useTitleCredits } from "@/features/catalog/use-title-credits";
import { groupByRole } from "@/lib/creator-roles";
import { EDITABLE_JOBS, MAX_NAMES, MAX_NAME_LENGTH, type CreatorCorrections, type EditableJob } from "@/types/media";

interface CreatorFieldsProps {
  entryId: string;
  corrections: CreatorCorrections;
  onChange: (corrections: CreatorCorrections) => void;
}

const placeholderFor = (job: EditableJob) => `Add ${/^[AI]/.test(job) ? "an" : "a"} ${job.toLowerCase()}`;

/** Who did each job, filled in with those the provider credits. */
export function CreatorFields({ entryId, corrections, onChange }: CreatorFieldsProps) {
  const state = useTitleCredits(entryId);
  const credited = new Map(
    groupByRole(state.status === "ready" ? state.data.credits.crew : [], []).map(({ role, names }) => [role, names]),
  );

  function change(job: EditableJob, names: string[]) {
    const others = { ...corrections };
    delete others[job];
    // An empty list stays while the field is being retyped, and isn't saved.
    onChange(isSameList(names, credited.get(job) ?? []) ? others : { ...others, [job]: names });
  }

  if (state.status === "loading") return <p className="text-sm text-muted-foreground">Loading creators...</p>;

  return (
    <>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t load the creators already known. Names you add here replace them.
        </p>
      )}
      {EDITABLE_JOBS.map((job) => {
        const automatic = credited.get(job) ?? [];
        // Only some titles credit one artist for all the art.
        if (job === "Artist" && automatic.length === 0 && !corrections.Artist) return null;
        return (
          <CorrectedList
            key={job}
            label={job}
            placeholder={placeholderFor(job)}
            values={corrections[job] ?? automatic}
            automatic={automatic}
            maxItems={MAX_NAMES}
            maxLength={MAX_NAME_LENGTH}
            onChange={(names) => change(job, names)}
          />
        );
      })}
    </>
  );
}
