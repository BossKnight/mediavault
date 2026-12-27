import { Book, Camera, FileText, Gamepad, List, User } from "@/components/ui/icons";
import type { Tab } from "@/components/ui/tabs";
import { EditBookDetailsTab } from "@/features/catalog/edit-book-details-tab";
import { EditBookMainTab } from "@/features/catalog/edit-book-main-tab";
import { EditComicDetailsTab } from "@/features/catalog/edit-comic-details-tab";
import { EditComicMainTab } from "@/features/catalog/edit-comic-main-tab";
import { EditCoverTab } from "@/features/catalog/edit-cover-tab";
import { EditMainTab } from "@/features/catalog/edit-main-tab";
import { EditPersonalTab } from "@/features/catalog/edit-personal-tab";
import { PlotField } from "@/features/catalog/plot-field";
import { useCopyRows } from "@/features/catalog/use-copy-rows";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { hasPublisher, type CatalogEntry } from "@/types/media";

export type EditTab = "main" | "details" | "personal" | "cover" | "description";

/** The tabs an entry is edited in, for the types that have them. */
export function useEditTabs(entry: CatalogEntry, form: EntryForm): Tab<EditTab>[] {
  const { fields, setField } = form;
  const { mediaType } = entry.mediaItem;
  const isGame = mediaType === "GAME";
  const [MainTab, DetailsTab] = hasPublisher(mediaType)
    ? [EditComicMainTab, EditComicDetailsTab]
    : [EditBookMainTab, EditBookDetailsTab];
  // The Main and Details tabs edit the same copies, so what they share is kept here.
  const copyRows = useCopyRows(form.copies, form.setCopies);
  const plotLabel = isGame ? "Description" : "Plot";

  const mainTabs: Tab<EditTab>[] = isGame
    ? [{ id: "main", label: "Main", icon: Gamepad, content: <EditMainTab entry={entry} form={form} /> }]
    : [
        { id: "main", label: "Main", icon: Book, content: <MainTab entry={entry} form={form} copyRows={copyRows} /> },
        {
          id: "details",
          label: "Details",
          icon: List,
          content: <DetailsTab entry={entry} form={form} copyRows={copyRows} />,
        },
      ];
  // Rating and notes belong to things the user owns.
  const personalTabs: Tab<EditTab>[] =
    fields.ownership === "OWNED"
      ? [{ id: "personal", label: "Personal", icon: User, content: <EditPersonalTab fields={fields} setField={setField} /> }]
      : [];

  return [
    ...mainTabs,
    ...personalTabs,
    { id: "cover", label: "Cover", icon: Camera, content: <EditCoverTab entry={entry} form={form} /> },
    {
      id: "description",
      label: plotLabel,
      icon: FileText,
      content: <PlotField entry={entry} label={plotLabel} rows={14} fields={fields} setField={setField} />,
    },
  ];
}
