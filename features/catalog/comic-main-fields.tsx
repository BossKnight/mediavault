import { FormField } from "@/components/ui/form-field";
import { automaticComicFields } from "@/features/catalog/comic-fields";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { automaticFields } from "@/features/catalog/detail-fields";
import { SeriesFields } from "@/features/catalog/series-fields";
import { SortTitleField } from "@/features/catalog/sort-title-field";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { formatReleaseDate, publicationHeading } from "@/lib/publication-facts";
import { MAX_ISSUE_NUMBER_LENGTH, MAX_PUBLISHER_LENGTH, MAX_TITLE_LENGTH, type CatalogEntry } from "@/types/media";

interface ComicMainFieldsProps extends Pick<EntryForm, "fields" | "setField"> {
  entry: CatalogEntry;
}

/** A comic or manga's series, title, dates and publisher, filled in with what's known. */
export function ComicMainFields({ entry, fields, setField }: ComicMainFieldsProps) {
  const automatic = automaticComicFields(entry);
  const { releaseDate } = automaticFields(entry);
  const isManga = entry.mediaItem.mediaType === "MANGA";

  return (
    <>
      {isManga ? (
        <OwnTitleField label="Series" entry={entry} fields={fields} setField={setField} />
      ) : (
        <IssueFields entry={entry} fields={fields} setField={setField} />
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
        {!isManga && (
          <>
            <CorrectedField
              label="Cover date"
              value={fields.coverDate}
              automatic={automatic.coverDate}
              maxLength={30}
              placeholder="e.g. Jul 2006"
              onChange={(date) => setField("coverDate", date)}
            />
            <CorrectedField
              label="Release date"
              type="date"
              value={fields.releaseDate}
              automatic={releaseDate}
              automaticLabel={releaseDate && formatReleaseDate(releaseDate)}
              onChange={(date) => setField("releaseDate", date)}
            />
          </>
        )}
        <CorrectedField
          label="Publisher"
          value={fields.comicPublisher}
          automatic={automatic.comicPublisher}
          maxLength={MAX_PUBLISHER_LENGTH}
          onChange={(publisher) => setField("comicPublisher", publisher)}
        />
        <CorrectedField
          label="Imprint"
          value={fields.imprint}
          automatic={automatic.imprint}
          maxLength={MAX_PUBLISHER_LENGTH}
          onChange={(imprint) => setField("imprint", imprint)}
        />
      </div>
      <FormField
        label="Series group"
        value={fields.seriesGroup}
        maxLength={MAX_TITLE_LENGTH}
        hint="Series with the same group are listed together under its name."
        onChange={(event) => setField("seriesGroup", event.target.value)}
      />
      <SortTitleField
        entryId={entry.id}
        value={fields.sortTitle}
        onChange={(sortTitle) => setField("sortTitle", sortTitle)}
      />
    </>
  );
}

/** A comic's place in its series and its own title. */
function IssueFields({ entry, fields, setField }: ComicMainFieldsProps) {
  const automatic = automaticComicFields(entry);
  // "Avengers #8" is named by its series and number, so what's left to call it is its story.
  const hasStoryTitle =
    entry.titleOverride === null && publicationHeading(entry.mediaItem.title, entry.mediaItem.comic).badge !== null;

  return (
    <>
      <SeriesFields
        entry={entry}
        series={fields.series}
        position={fields.seriesPosition}
        hasSortTitle={fields.sortTitle.trim() !== ""}
        onSeriesChange={(series) => setField("series", series)}
        onPositionChange={(position) => setField("seriesPosition", position)}
      />
      <CorrectedField
        label="Issue no."
        value={fields.issueNumber}
        automatic={automatic.issueNumber}
        maxLength={MAX_ISSUE_NUMBER_LENGTH}
        onChange={(issueNumber) => setField("issueNumber", issueNumber)}
      />
      {hasStoryTitle ? (
        <CorrectedField
          label="Title"
          value={fields.storyTitle}
          automatic={automatic.storyTitle}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(storyTitle) => setField("storyTitle", storyTitle)}
        />
      ) : (
        <OwnTitleField label="Title" entry={entry} fields={fields} setField={setField} />
      )}
    </>
  );
}

function OwnTitleField({ label, entry, fields, setField }: ComicMainFieldsProps & { label: string }) {
  return (
    <CorrectedField
      label={label}
      value={fields.titleOverride}
      automatic={entry.mediaItem.title}
      maxLength={MAX_TITLE_LENGTH}
      onChange={(title) => setField("titleOverride", title)}
    />
  );
}
