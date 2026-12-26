import { Button } from "@/components/ui/button";
import { ChevronDown } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export type StepDirection = "previous" | "next";

const DIRECTIONS: { direction: StepDirection; label: string }[] = [
  { direction: "previous", label: "Previous" },
  { direction: "next", label: "Next" },
];

interface StepButtonsProps {
  canStep: Record<StepDirection, boolean>;
  onStep: (direction: StepDirection) => void;
  disabled: boolean;
  // Each entry has its own form, so the pressed button is new after a step.
  focusOnMount: StepDirection | null;
}

/** Moves to the entry before or after this one in the list it was opened from. */
export function StepButtons({ canStep, onStep, disabled, focusOnMount }: StepButtonsProps) {
  return DIRECTIONS.map(({ direction, label }) => (
    <Button
      key={direction}
      variant="secondary"
      aria-label={label}
      // Unlike `disabled`, this keeps focus on the button at either end of the list.
      aria-disabled={disabled || !canStep[direction]}
      autoFocus={focusOnMount === direction}
      onClick={() => onStep(direction)}
      className="px-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:border-border"
    >
      <ChevronDown
        aria-hidden
        className={cn("h-4 w-4", direction === "previous" ? "rotate-90" : "-rotate-90 sm:order-last")}
      />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  ));
}
