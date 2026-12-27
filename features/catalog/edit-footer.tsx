import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { StepButtons, type StepDirection } from "@/features/catalog/step-buttons";

export interface EditSteps {
  canStep: Record<StepDirection, boolean>;
  onStep: (direction: StepDirection) => void;
}

interface EditFooterProps {
  error: string | null;
  // null when there's no list to move through.
  steps: EditSteps | null;
  // The button that led here, which gets focus back.
  steppedBy: StepDirection | null;
  disabled: boolean;
  saveLabel: string;
  onSave: () => void;
  onCancel: () => void;
}

/** The bottom of an edit window: what went wrong, moving through the list, and saving. */
export function EditFooter({ error, steps, steppedBy, disabled, saveLabel, onSave, onCancel }: EditFooterProps) {
  return (
    <>
      {error && <ErrorMessage message={error} />}
      <div className="flex shrink-0 items-center gap-2 border-t border-border pt-4">
        {steps && <StepButtons {...steps} disabled={disabled} focusOnMount={steppedBy} />}
        <Button variant="ghost" onClick={onCancel} disabled={disabled} className="ml-auto">
          Cancel
        </Button>
        <Button onClick={onSave} disabled={disabled}>
          {saveLabel}
        </Button>
      </div>
    </>
  );
}
