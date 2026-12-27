import { type ReactNode, useState } from "react";
import { EditDialogFrame } from "@/features/catalog/edit-dialog-frame";
import type { EditSteps } from "@/features/catalog/edit-footer";
import type { StepDirection } from "@/features/catalog/step-buttons";

export type PartTab = "main" | "personal" | "cover" | "plot";

export interface PartFormProps<Part> {
  part: Part;
  tab: PartTab;
  onTabChange: (tab: PartTab) => void;
  steps: EditSteps;
  steppedBy: StepDirection | null;
  onSaved: () => void;
  onCancel: () => void;
  onUnsavedChange: (unsaved: boolean) => void;
}

interface PartEditDialogProps<Part> {
  part: Part;
  // The list it's in, which Previous and Next move through.
  parts: Part[];
  nameOf: (part: Part) => string;
  onSaved: () => void;
  onClose: () => void;
  // Returns the form. Give it `key={part.id}`, so that each one starts afresh.
  children: (form: PartFormProps<Part>) => ReactNode;
}

/** Edits one season or episode in tabs, and moves to the ones around it without closing. */
export function PartEditDialog<Part extends { id: number }>({ part, parts, nameOf, onSaved, onClose, children }: PartEditDialogProps<Part>) {
  const [shown, setShown] = useState(part);
  const [tab, setTab] = useState<PartTab>("main");
  const [steppedBy, setSteppedBy] = useState<StepDirection | null>(null);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);

  const index = parts.findIndex(({ id }) => id === shown.id);
  const neighbors = { previous: parts[index - 1], next: parts[index + 1] };
  const canDiscard = () => !hasUnsavedEdits || window.confirm("Discard your unsaved changes?");

  function step(direction: StepDirection) {
    const neighbor = neighbors[direction];
    if (!neighbor || !canDiscard()) return;
    setShown(neighbor);
    setSteppedBy(direction);
  }

  function close() {
    if (canDiscard()) onClose();
  }

  return (
    <EditDialogFrame name={nameOf(shown)} hasStepped={steppedBy !== null} onClose={close}>
      {children({
        part: shown,
        tab,
        onTabChange: setTab,
        steps: { canStep: { previous: Boolean(neighbors.previous), next: Boolean(neighbors.next) }, onStep: step },
        steppedBy,
        onSaved,
        onCancel: close,
        onUnsavedChange: setHasUnsavedEdits,
      })}
    </EditDialogFrame>
  );
}
