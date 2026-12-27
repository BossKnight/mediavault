import { Camera, Tv } from "@/components/ui/icons";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { PartEditDialog, type PartFormProps } from "@/features/catalog/part-edit-dialog";
import { automaticSeason, onlyPartNumber, readSeason, type SeasonFields, toSeasonEdit } from "@/features/catalog/part-fields";
import { PartForm } from "@/features/catalog/part-form";
import { usePartForm } from "@/features/catalog/use-part-form";
import { formatDay } from "@/lib/publication-facts";
import { type CatalogEntry, getDisplayTitle, MAX_TITLE_LENGTH, type ShowSeason } from "@/types/media";

interface SeasonEditDialogProps {
  entry: CatalogEntry;
  season: ShowSeason;
  seasons: ShowSeason[];
  onSaved: () => void;
  onClose: () => void;
}

/** Edits a season of a TV show, and rates it. */
export function SeasonEditDialog({ entry, season, seasons, onSaved, onClose }: SeasonEditDialogProps) {
  return (
    <PartEditDialog
      part={season}
      parts={seasons}
      nameOf={({ name }) => `${getDisplayTitle(entry)}, ${name}`}
      onSaved={onSaved}
      onClose={onClose}
    >
      {(props) => <SeasonForm key={props.part.id} entry={entry} {...props} />}
    </PartEditDialog>
  );
}

function SeasonForm({ entry, part: season, onSaved, onUnsavedChange, ...layout }: PartFormProps<ShowSeason> & { entry: CatalogEntry }) {
  const form = usePartForm({
    initialFields: readSeason(season),
    path: `${entry.id}/seasons/${season.id}`,
    toEdit: (fields) => toSeasonEdit(fields, season),
    onSaved,
    onUnsavedChange,
  });
  const tabProps = { fields: form.fields, automatic: automaticSeason(season), setField: form.setField };

  return (
    <PartForm
      {...layout}
      form={form}
      isRateable={entry.ownership === "OWNED"}
      automaticPlot={tabProps.automatic.overview}
      mainTab={{ id: "main", label: "Season", icon: Tv, content: <SeasonMainTab {...tabProps} /> }}
      coverTab={{ id: "cover", label: "Cover", icon: Camera, content: <SeasonCoverTab {...tabProps} /> }}
    />
  );
}

interface SeasonTabProps {
  fields: SeasonFields;
  automatic: SeasonFields;
  setField: <Key extends keyof SeasonFields>(key: Key, value: SeasonFields[Key]) => void;
}

function SeasonMainTab({ fields, automatic, setField }: SeasonTabProps) {
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <CorrectedField
        label="Name"
        value={fields.name}
        automatic={automatic.name}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(name) => setField("name", name)}
      />
      <CorrectedField
        label="Season number"
        inputMode="numeric"
        value={fields.number}
        automatic={automatic.number}
        onChange={(number) => setField("number", onlyPartNumber(number))}
      />
      <CorrectedField
        label="Premiered"
        type="date"
        value={fields.airDate}
        automatic={automatic.airDate}
        automaticLabel={automatic.airDate && formatDay(automatic.airDate)}
        onChange={(airDate) => setField("airDate", airDate)}
      />
    </div>
  );
}

function SeasonCoverTab({ fields, automatic, setField }: SeasonTabProps) {
  // A link that's still being typed has no picture yet.
  const pictureUrl = URL.canParse(fields.posterUrl.trim()) ? fields.posterUrl.trim() : automatic.posterUrl;

  return (
    <div className="grid gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="flex aspect-[2/3] w-40 items-center justify-center self-start overflow-hidden rounded-lg border border-border bg-surface-raised text-sm text-muted-foreground sm:w-full">
        {pictureUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the user's own link can be on any site
          <img src={pictureUrl} alt="Current cover" className="h-full w-full object-contain" />
        ) : (
          "No cover"
        )}
      </div>
      <CorrectedField
        label="Cover image URL"
        inputMode="url"
        value={fields.posterUrl}
        automatic={automatic.posterUrl}
        automaticLabel="the original cover"
        placeholder="https://..."
        onChange={(posterUrl) => setField("posterUrl", posterUrl)}
      />
    </div>
  );
}
