import { useEffect, useState } from "react";
import { readBookFields, toBookCorrections } from "@/features/catalog/book-fields";
import { readComicFields, toComicCorrections } from "@/features/catalog/comic-fields";
import { readDetailFields, toDetailCorrections } from "@/features/catalog/detail-fields";
import { deleteEntry, saveEntry, type EntryChanges } from "@/features/catalog/entry-requests";
import { readScreenFields, toScreenCorrections } from "@/features/catalog/screen-fields";
import { usePhotoEdits } from "@/features/catalog/use-photo-edits";
import { storedCopyIds, type CopyFields } from "@/lib/copies";
import { hasPublisher, type CatalogEntry, type ChoosableBox } from "@/types/media";

interface EntryFormOptions {
  entry: CatalogEntry;
  // Whether the title field starts with the provider's title, rather than
  // blank until the user corrects it.
  showsAutomaticTitle?: boolean;
  onSaved: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  // Reports whether closing the form now would lose anything.
  onUnsavedChange?: (unsaved: boolean) => void;
}

interface CopyEdits {
  copies: CopyFields[];
  startingCopyIds: string[];
}

function readFields(entry: CatalogEntry, showsAutomaticTitle: boolean) {
  return {
    ownership: entry.ownership,
    rating: entry.rating,
    reviewNotes: entry.reviewNotes ?? "",
    titleOverride: entry.titleOverride ?? (showsAutomaticTitle ? entry.mediaItem.title : ""),
    coverUrlOverride: entry.coverUrlOverride ?? "",
    series: entry.seriesOverride ?? entry.mediaItem.seriesName ?? "",
    seriesPosition: entry.seriesPosition?.toString() ?? "",
    sortTitle: entry.sortTitle ?? "",
    bookKindOverride: entry.bookKindOverride,
    wantedFormat: entry.wantedFormat,
    ...readDetailFields(entry),
    ...readBookFields(entry),
    ...readComicFields(entry),
    ...readScreenFields(entry),
  };
}

export type EntryFields = ReturnType<typeof readFields>;

const isSameField = (a: EntryFields[keyof EntryFields], b: EntryFields[keyof EntryFields]) =>
  // Lists of names, or of names by job.
  typeof a === "object" ? JSON.stringify(a) === JSON.stringify(b) : a === b;

/** The corrections offered for a title of this type. */
function toCorrections(fields: EntryFields, entry: CatalogEntry): Partial<EntryChanges> {
  const corrections = toDetailCorrections(fields, entry);
  const { mediaType } = entry.mediaItem;
  if (mediaType === "GAME") return corrections;
  const { overviewOverride, releaseDateOverride } = corrections;
  if (mediaType === "BOOK") return { ...toBookCorrections(fields, entry), overviewOverride };
  if (hasPublisher(mediaType)) {
    return { ...toComicCorrections(fields, entry), overviewOverride, releaseDateOverride };
  }
  return { ...toScreenCorrections(fields, entry), overviewOverride };
}

// Every field is sent together, so switching lists never discards edits. The
// owned-only ones are hidden for a wishlist item but still sent, so they
// survive a later move back.
function toChanges(
  fields: EntryFields,
  copyEdits: CopyEdits | null,
  entry: CatalogEntry,
  removedImageIds: string[],
  chosenBoxes: ChoosableBox[],
): EntryChanges {
  const { mediaItem: automatic } = entry;
  const seriesName = fields.series.trim();
  const title = fields.titleOverride.trim();
  return {
    ownership: fields.ownership,
    rating: fields.rating,
    bookKindOverride: fields.bookKindOverride,
    wantedFormat: fields.wantedFormat,
    // Matching the automatic series keeps following it.
    seriesOverride: seriesName === (automatic.seriesName ?? "") ? null : seriesName,
    // A place means nothing outside a series.
    seriesPosition: seriesName && fields.seriesPosition ? Number(fields.seriesPosition) : null,
    sortTitle: fields.sortTitle.trim() || null,
    reviewNotes: fields.reviewNotes.trim() || null,
    titleOverride: title === automatic.title ? null : title || null,
    coverUrlOverride: fields.coverUrlOverride.trim() || null,
    ...toCorrections(fields, entry),
    ...copyEdits,
    removedImageIds,
    ...(chosenBoxes.length > 0 && { chosenBoxIds: chosenBoxes.map(({ id }) => id) }),
  };
}

export type EntryForm = ReturnType<typeof useEntryForm>;

/** The state of an entry's edit form, saving it and removing the entry. */
export function useEntryForm({
  entry,
  showsAutomaticTitle = false,
  onSaved,
  onDeleted,
  onUnsavedChange,
}: EntryFormOptions) {
  const [initialFields] = useState(() => readFields(entry, showsAutomaticTitle));
  const [fields, setFields] = useState(initialFields);
  const [editedCopies, setEditedCopies] = useState<CopyEdits | null>(null);
  const [chosenBoxes, setChosenBoxes] = useState<ChoosableBox[]>([]);
  const photos = usePhotoEdits(entry.images);
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unsaved =
    editedCopies !== null ||
    photos.changed ||
    chosenBoxes.length > 0 ||
    (Object.keys(fields) as (keyof EntryFields)[]).some((key) => !isSameField(fields[key], initialFields[key]));

  useEffect(() => {
    onUnsavedChange?.(unsaved);
    return () => onUnsavedChange?.(false);
  }, [unsaved, onUnsavedChange]);

  function setField<Key extends keyof EntryFields>(key: Key, value: EntryFields[Key]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  /** Remembers which stored copies the first edit was made to, even if the entry reloads after it. */
  function setCopies(copies: CopyFields[]) {
    setEditedCopies((current) => ({
      copies,
      startingCopyIds: current?.startingCopyIds ?? storedCopyIds(entry.copies),
    }));
  }

  /** Shows this box for its platform, in place of any cover of the user's own. */
  function chooseBox(box: ChoosableBox) {
    setChosenBoxes((current) => [...current.filter(({ platform }) => platform !== box.platform), box]);
    setField("coverUrlOverride", "");
  }

  /** Uploads the new photos and returns the cover's lasting address, or null when an upload failed. */
  async function uploadPhotos(): Promise<string | null> {
    let cover = fields.coverUrlOverride;
    const uploadError = await photos.upload(entry.id, (previewUrl, url) => {
      if (cover !== previewUrl) return;
      cover = url;
      setField("coverUrlOverride", url);
    });
    if (uploadError) setError(uploadError);
    return uploadError ? null : cover;
  }

  async function save() {
    setPending("save");
    setError(null);
    const coverUrlOverride = await uploadPhotos();
    if (coverUrlOverride === null) {
      setPending(null);
      return;
    }
    const changes = toChanges(
      { ...fields, coverUrlOverride },
      editedCopies,
      entry,
      photos.removedIds,
      chosenBoxes,
    );
    const result = await saveEntry(entry.id, changes);
    setPending(null);
    if (result.error !== undefined) setError(result.error);
    else onSaved(result.entry);
  }

  async function remove() {
    setPending("delete");
    setError(null);
    const result = await deleteEntry(entry.id);
    setPending(null);
    if (result.error) setError(result.error);
    else onDeleted();
  }

  return {
    fields,
    setField,
    photos,
    chosenBoxes,
    chooseBox,
    copies: editedCopies?.copies ?? entry.copies,
    setCopies,
    pending,
    error,
    save,
    remove,
  };
}
