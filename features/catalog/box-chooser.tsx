import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { CoverChoice } from "@/features/catalog/cover-choice";
import { useBoxChoices } from "@/features/catalog/use-box-choices";
import { boxScanUrl } from "@/lib/covers";
import { platformName, type BoxChoices, type ChoosableBox } from "@/types/media";

interface BoxChooserProps {
  entryId: string;
  // Those picked while the form is open.
  chosen: ChoosableBox[];
  disabled: boolean;
  onChoose: (box: ChoosableBox) => void;
}

/** Swaps a game's box for another version of it, or for one from another region. */
export function BoxChooser({ entryId, chosen, disabled, onChoose }: BoxChooserProps) {
  const { choices, isLoading, error, load } = useBoxChoices(entryId);
  const [open, setOpen] = useState(false);

  function toggle() {
    if (!open && !choices) void load();
    setOpen(!open);
  }

  return (
    <div className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" onClick={toggle} aria-expanded={open} disabled={disabled} className="self-start">
        {open ? "Hide boxes" : "Choose box"}
      </Button>
      {open && (
        <div aria-busy={isLoading} className="flex flex-col gap-4">
          {isLoading && <p role="status" className="text-xs text-muted-foreground">Loading boxes...</p>}
          {error && (
            <div className="flex flex-col items-start gap-2">
              <ErrorMessage message={error} />
              <Button variant="secondary" size="sm" onClick={load}>
                Try again
              </Button>
            </div>
          )}
          {choices?.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No boxes found for this game yet. New games and platforms are looked up once a day.
            </p>
          )}
          {choices?.map((group) => (
            <PlatformBoxes
              key={group.platform}
              group={group}
              chosenId={chosen.find(({ platform }) => platform === group.platform)?.id}
              onChoose={onChoose}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface PlatformBoxesProps {
  group: BoxChoices;
  chosenId: string | undefined;
  onChoose: (box: ChoosableBox) => void;
}

function PlatformBoxes({ group: { platform, boxes }, chosenId, onChoose }: PlatformBoxesProps) {
  const isChecked = (box: ChoosableBox) => (chosenId ? box.id === chosenId : box.isShown);

  return (
    <div role="radiogroup" aria-label={`${platformName(platform)} box`} className="flex flex-col gap-2">
      <p aria-hidden="true" className="text-xs font-medium text-muted-foreground">
        {platformName(platform)}
      </p>
      <div className="grid grid-cols-3 items-end gap-3 sm:grid-cols-4">
        {boxes.map((box) => (
          <CoverChoice
            key={box.id}
            group={`box-${platform}`}
            label={box.region ?? "Region not listed"}
            pictureUrl={boxScanUrl(box.url)}
            shape={box.shape ?? 3 / 4}
            checked={isChecked(box)}
            onSelect={() => onChoose(box)}
          />
        ))}
      </div>
    </div>
  );
}
