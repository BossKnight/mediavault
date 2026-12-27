import { Book, Camera, FileText, Film, Gamepad, Grid, List, Tv, User } from "@/components/ui/icons";
import type { Tab } from "@/components/ui/tabs";
import { EditBookDetailsTab } from "@/features/catalog/edit-book-details-tab";
import { EditBookMainTab } from "@/features/catalog/edit-book-main-tab";
import { EditComicDetailsTab } from "@/features/catalog/edit-comic-details-tab";
import { EditComicMainTab } from "@/features/catalog/edit-comic-main-tab";
import { EditCoverTab } from "@/features/catalog/edit-cover-tab";
import { EditEditionTab } from "@/features/catalog/edit-edition-tab";
import { EditMainTab } from "@/features/catalog/edit-main-tab";
import { EditPersonalTab } from "@/features/catalog/edit-personal-tab";
import { EditScreenMainTab } from "@/features/catalog/edit-screen-main-tab";
import { EditScreenPlotTab } from "@/features/catalog/edit-screen-plot-tab";
import { PlotField } from "@/features/catalog/plot-field";
import { type CopyRows, useCopyRows } from "@/features/catalog/use-copy-rows";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { hasImdbData, hasPublisher, type CatalogEntry } from "@/types/media";

export type EditTab = "main" | "details" | "edition" | "personal" | "cover" | "description";

/** The tabs before Personal: what the title is, and its copies. */
function titleTabs(entry: CatalogEntry, form: EntryForm, copyRows: CopyRows): Tab<EditTab>[] {
  const { mediaType } = entry.mediaItem;
  if (mediaType === "BOOK" || hasPublisher(mediaType)) {
    const tabProps = { entry, form, copyRows };
    const [MainTab, DetailsTab] =
      mediaType === "BOOK" ? [EditBookMainTab, EditBookDetailsTab] : [EditComicMainTab, EditComicDetailsTab];
    return [
      { id: "main", label: "Main", icon: Book, content: <MainTab {...tabProps} /> },
      { id: "details", label: "Details", icon: List, content: <DetailsTab {...tabProps} /> },
    ];
  }
  if (hasImdbData(mediaType)) {
    const kind = mediaType === "TV" ? { label: "Show", icon: Tv } : { label: "Movie", icon: Film };
    return [
      { id: "main", ...kind, content: <EditScreenMainTab entry={entry} form={form} /> },
      { id: "edition", label: "Edition", icon: Grid, content: <EditEditionTab entry={entry} form={form} /> },
    ];
  }
  return [{ id: "main", label: "Main", icon: Gamepad, content: <EditMainTab entry={entry} form={form} /> }];
}

function plotTab(entry: CatalogEntry, form: EntryForm): Tab<EditTab> {
  const { mediaType } = entry.mediaItem;
  const label = mediaType === "GAME" ? "Description" : "Plot";
  const content = hasImdbData(mediaType) ? (
    <EditScreenPlotTab entry={entry} form={form} />
  ) : (
    <PlotField entry={entry} label={label} rows={14} fields={form.fields} setField={form.setField} />
  );
  return { id: "description", label, icon: FileText, content };
}

/** The tabs an entry is edited in, for the types that have them. */
export function useEditTabs(entry: CatalogEntry, form: EntryForm): Tab<EditTab>[] {
  const { fields, setField } = form;
  // The Main and Details tabs of books, comics and manga edit the same copies, so what they share is kept here.
  const copyRows = useCopyRows(form.copies, form.setCopies);
  // Rating and notes belong to things the user owns.
  const personalTabs: Tab<EditTab>[] =
    fields.ownership === "OWNED"
      ? [{ id: "personal", label: "Personal", icon: User, content: <EditPersonalTab fields={fields} setField={setField} /> }]
      : [];

  return [
    ...titleTabs(entry, form, copyRows),
    ...personalTabs,
    { id: "cover", label: "Cover", icon: Camera, content: <EditCoverTab entry={entry} form={form} /> },
    plotTab(entry, form),
  ];
}
