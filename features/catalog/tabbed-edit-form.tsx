import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Camera, FileText, Gamepad, User } from "@/components/ui/icons";
import { type Tab, Tabs } from "@/components/ui/tabs";
import { EditCoverTab } from "@/features/catalog/edit-cover-tab";
import { EditMainTab } from "@/features/catalog/edit-main-tab";
import { EditPersonalTab } from "@/features/catalog/edit-personal-tab";
import { StepButtons, type StepDirection } from "@/features/catalog/step-buttons";
import { useEntryForm } from "@/features/catalog/use-entry-form";
import { LIST_NAMES } from "@/lib/added-notice";
import type { CatalogEntry } from "@/types/media";

export type EditTab = "main" | "personal" | "cover" | "description";

interface TabbedEditFormProps {
  entry: CatalogEntry;
  tab: EditTab;
  onTabChange: (tab: EditTab) => void;
  // null when the entry wasn't opened from a list.
  steps: { canStep: Record<StepDirection, boolean>; onStep: (direction: StepDirection) => void } | null;
  // The button that led to this entry, which gets focus back.
  steppedBy: StepDirection | null;
  onSaved: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  onCancel: () => void;
  onUnsavedChange: (unsaved: boolean) => void;
}

/** The edit form split into tabs, for the edit dialog. Give it `key={entry.id}`. */
export function TabbedEditForm({
  entry,
  tab,
  onTabChange,
  steps,
  steppedBy,
  onSaved,
  onDeleted,
  onCancel,
  onUnsavedChange,
}: TabbedEditFormProps) {
  const form = useEntryForm({ entry, showsAutomaticTitle: true, onSaved, onDeleted, onUnsavedChange });
  const { fields, setField, pending, error } = form;
  const saveLabel = fields.ownership === entry.ownership ? "Save" : `Move to ${LIST_NAMES[fields.ownership]}`;

  const tabs: Tab<EditTab>[] = [
    { id: "main", label: "Main", icon: Gamepad, content: <EditMainTab entry={entry} form={form} /> },
    { id: "cover", label: "Cover", icon: Camera, content: <EditCoverTab entry={entry} form={form} /> },
    {
      id: "description",
      label: "Description",
      icon: FileText,
      readOnly: true,
      content: (
        <p className="whitespace-pre-line text-sm leading-relaxed text-surface-foreground">
          {entry.mediaItem.overview ?? "No description yet."}
        </p>
      ),
    },
  ];
  // Rating and notes belong to things the user owns.
  if (fields.ownership === "OWNED") {
    tabs.splice(1, 0, {
      id: "personal",
      label: "Personal",
      icon: User,
      content: <EditPersonalTab fields={fields} setField={setField} />,
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Tabs
        label="What to edit"
        tabs={tabs}
        value={tabs.some(({ id }) => id === tab) ? tab : "main"}
        onChange={onTabChange}
      />
      {error && <ErrorMessage message={error} />}
      <div className="flex shrink-0 items-center gap-2 border-t border-border pt-4">
        {steps && <StepButtons {...steps} disabled={pending !== null} focusOnMount={steppedBy} />}
        <Button variant="ghost" onClick={onCancel} disabled={pending !== null} className="ml-auto">
          Cancel
        </Button>
        <Button onClick={form.save} disabled={pending !== null}>
          {pending === "save" ? "Saving..." : saveLabel}
        </Button>
      </div>
    </div>
  );
}
