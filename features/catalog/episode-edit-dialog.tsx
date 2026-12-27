import { Tv } from "@/components/ui/icons";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { PartEditDialog, type PartFormProps } from "@/features/catalog/part-edit-dialog";
import {
  automaticEpisode,
  type EpisodeFields,
  onlyPartNumber,
  onlyRuntime,
  readEpisode,
  toEpisodeEdit,
} from "@/features/catalog/part-fields";
import { PartForm } from "@/features/catalog/part-form";
import { usePartForm } from "@/features/catalog/use-part-form";
import { formatDay } from "@/lib/publication-facts";
import { type CatalogEntry, getDisplayTitle, MAX_TITLE_LENGTH, type SeasonEpisode } from "@/types/media";

interface EpisodeEditDialogProps {
  entry: CatalogEntry;
  seasonName: string;
  episode: SeasonEpisode;
  episodes: SeasonEpisode[];
  onSaved: () => void;
  onClose: () => void;
}

/** Edits an episode of a TV show, and rates it. */
export function EpisodeEditDialog({ entry, seasonName, episode, episodes, onSaved, onClose }: EpisodeEditDialogProps) {
  return (
    <PartEditDialog
      part={episode}
      parts={episodes}
      nameOf={({ number }) => `${getDisplayTitle(entry)}, ${seasonName}, Episode ${number}`}
      onSaved={onSaved}
      onClose={onClose}
    >
      {(props) => <EpisodeForm key={props.part.id} entry={entry} {...props} />}
    </PartEditDialog>
  );
}

function EpisodeForm({ entry, part: episode, onSaved, onUnsavedChange, ...layout }: PartFormProps<SeasonEpisode> & { entry: CatalogEntry }) {
  const form = usePartForm({
    initialFields: readEpisode(episode),
    path: `${entry.id}/episodes/${episode.id}`,
    toEdit: (fields) => toEpisodeEdit(fields, episode),
    onSaved,
    onUnsavedChange,
  });
  const automatic = automaticEpisode(episode);

  return (
    <PartForm
      {...layout}
      form={form}
      isRateable={entry.ownership === "OWNED"}
      automaticPlot={automatic.overview}
      mainTab={{
        id: "main",
        label: "Episode",
        icon: Tv,
        content: (
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <EpisodeTitleFields fields={form.fields} automatic={automatic} setField={form.setField} />
            <EpisodeFactFields fields={form.fields} automatic={automatic} setField={form.setField} />
          </div>
        ),
      }}
    />
  );
}

interface EpisodeFieldsProps {
  fields: EpisodeFields;
  automatic: EpisodeFields;
  setField: <Key extends keyof EpisodeFields>(key: Key, value: EpisodeFields[Key]) => void;
}

function EpisodeTitleFields({ fields, automatic, setField }: EpisodeFieldsProps) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <CorrectedField
        label="Title"
        value={fields.name}
        automatic={automatic.name}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(name) => setField("name", name)}
      />
      <CorrectedField
        label="Original title"
        value={fields.originalTitle}
        automatic=""
        maxLength={MAX_TITLE_LENGTH}
        onChange={(title) => setField("originalTitle", title)}
      />
      <CorrectedField
        label="English title"
        value={fields.englishTitle}
        automatic=""
        maxLength={MAX_TITLE_LENGTH}
        onChange={(title) => setField("englishTitle", title)}
      />
    </div>
  );
}

function EpisodeFactFields({ fields, automatic, setField }: EpisodeFieldsProps) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <CorrectedField
        label="Episode number"
        inputMode="numeric"
        value={fields.number}
        automatic={automatic.number}
        onChange={(number) => setField("number", onlyPartNumber(number))}
      />
      <CorrectedField
        label="Aired"
        type="date"
        value={fields.airDate}
        automatic={automatic.airDate}
        automaticLabel={automatic.airDate && formatDay(automatic.airDate)}
        onChange={(airDate) => setField("airDate", airDate)}
      />
      <CorrectedField
        label="Duration (minutes)"
        inputMode="numeric"
        value={fields.runtime}
        automatic={automatic.runtime}
        onChange={(runtime) => setField("runtime", onlyRuntime(runtime))}
      />
    </div>
  );
}
