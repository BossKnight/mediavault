import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Tabs } from "@/components/ui/tabs";
import { StepButtons, type StepDirection } from "@/features/catalog/step-buttons";
import { type EditTab, useEditTabs } from "@/features/catalog/use-edit-tabs";
import { useEntryForm } from "@/features/catalog/use-entry-form";
import { LIST_NAMES } from "@/lib/added-notice";
import type { CatalogEntry } from "@/types/media";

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
