import { BoxChooser } from "@/features/catalog/box-chooser";
import { PhotoFields } from "@/features/catalog/photo-fields";
import { CoverLinkField } from "@/features/catalog/title-cover-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { boxScanUrl } from "@/lib/covers";
import { getDisplayBox, type CatalogEntry } from "@/types/media";

interface EditCoverTabProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** The cover as it will be saved, beside the ways to change it. */
export function EditCoverTab({ entry, form }: EditCoverTabProps) {
  const { fields, setField, pending } = form;
  const setCoverUrl = (coverUrl: string) => setField("coverUrlOverride", coverUrl);
  const savedBox = getDisplayBox({ ...entry, coverUrlOverride: null });
  const box = form.chosenBoxes.find(({ platform }) => platform === savedBox?.platform) ?? savedBox;
  const originalUrl = box ? boxScanUrl(box.url) : entry.mediaItem.coverUrl;
  // A link that's still being typed has no picture yet.
  const isUsable = URL.canParse(fields.coverUrlOverride, window.location.origin);
  const pictureUrl = (isUsable && fields.coverUrlOverride) || originalUrl;

  return (
    <div className="grid gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="flex aspect-[3/4] w-40 items-center justify-center self-start overflow-hidden rounded-lg border border-border bg-surface-raised text-sm text-muted-foreground sm:w-full">
        {pictureUrl ? (
          // CoverFrame would pull a second copy of next/image into the vault's first load.
          // eslint-disable-next-line @next/next/no-img-element -- it may be a photo that isn't uploaded yet
          <img src={pictureUrl} alt="Current cover" className="h-full w-full object-contain" />
        ) : (
          "No cover"
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <PhotoFields
          title={entry.mediaItem}
          box={box}
          photos={form.photos}
          coverUrl={fields.coverUrlOverride}
          disabled={pending !== null}
          onCoverUrlChange={setCoverUrl}
        >
          {entry.mediaItem.mediaType === "GAME" && entry.mediaItem.source !== "MANUAL" && (
            <BoxChooser
              entryId={entry.id}
              chosen={form.chosenBoxes}
              disabled={pending !== null}
              onChoose={form.chooseBox}
            />
          )}
        </PhotoFields>
        <CoverLinkField entry={entry} coverUrl={fields.coverUrlOverride} onChange={setCoverUrl} />
      </div>
    </div>
  );
}
