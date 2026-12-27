import { ComicCopyFields, MangaCopyFields } from "@/features/catalog/comic-copy-fields";
import { ComicMainFields } from "@/features/catalog/comic-main-fields";
import { CopyList } from "@/features/catalog/copy-list";
import { EditListFooter } from "@/features/catalog/edit-list-footer";
import { FormatSelect } from "@/features/catalog/format-select";
import { useComicCovers } from "@/features/catalog/use-comic-covers";
import type { CopyRows } from "@/features/catalog/use-copy-rows";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { useReleasedVolumes } from "@/features/catalog/use-released-volumes";
import { COMIC_FORMATS, MANGA_FORMATS, type CatalogEntry } from "@/types/media";

interface EditComicTabProps {
  entry: CatalogEntry;
  form: EntryForm;
  copyRows: CopyRows;
}

/** What the comic or manga is, and the copies owned or the format wanted. */
export function EditComicMainTab({ entry, form, copyRows }: EditComicTabProps) {
  const { fields, setField } = form;
  const isManga = entry.mediaItem.mediaType === "MANGA";
  const covers = useComicCovers(entry.mediaItem);
  const releasedVolumes = useReleasedVolumes(entry.mediaItem);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <ComicMainFields entry={entry} fields={fields} setField={setField} />
        </div>
        <div className="min-w-0">
          {fields.ownership === "OWNED" ? (
            <CopyList {...copyRows}>
              {(copy, change) =>
                isManga ? (
                  <MangaCopyFields copy={copy} releasedVolumes={releasedVolumes} onChange={change} />
                ) : (
                  <ComicCopyFields copy={copy} covers={covers} onChange={change} />
                )
              }
            </CopyList>
          ) : (
            <FormatSelect
              label="Format you want"
              value={fields.wantedFormat}
              formats={isManga ? MANGA_FORMATS : COMIC_FORMATS}
              onChange={(format) => setField("wantedFormat", format)}
            />
          )}
        </div>
      </div>
      <EditListFooter entry={entry} form={form} />
    </div>
  );
}
