import { Tabs } from "@/components/ui/tabs";
import { EditFooter, type EditSteps } from "@/features/catalog/edit-footer";
import type { StepDirection } from "@/features/catalog/step-buttons";
import { type EditTab, useEditTabs } from "@/features/catalog/use-edit-tabs";
import { useEntryForm } from "@/features/catalog/use-entry-form";
import { LIST_NAMES } from "@/lib/added-notice";
import type { CatalogEntry } from "@/types/media";

interface TabbedEditFormProps {
  entry: CatalogEntry;
  tab: EditTab;
  onTabChange: (tab: EditTab) => void;
  // null when the entry wasn't opened from a list.
  steps: EditSteps | null;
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
  const { fields, pending, error } = form;
  const saveLabel = fields.ownership === entry.ownership ? "Save" : `Move to ${LIST_NAMES[fields.ownership]}`;

  const tabs = useEditTabs(entry, form);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Tabs
        label="What to edit"
        tabs={tabs}
        value={tabs.some(({ id }) => id === tab) ? tab : "main"}
        onChange={onTabChange}
      />
      <EditFooter
        error={error}
        steps={steps}
        steppedBy={steppedBy}
        disabled={pending !== null}
        saveLabel={pending === "save" ? "Saving..." : saveLabel}
        onSave={form.save}
        onCancel={onCancel}
      />
    </div>
  );
}
