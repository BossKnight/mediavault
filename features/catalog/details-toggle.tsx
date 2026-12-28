import { Button } from "@/components/ui/button";

interface DetailsToggleProps {
  isHidden: boolean;
  onToggle: () => void;
}

/** Shows or hides the details beside the list, on screens wide enough for them. */
export function DetailsToggle({ isHidden, onToggle }: DetailsToggleProps) {
  return (
    <Button variant="ghost" className="hidden xl:inline-flex" onClick={onToggle}>
      {isHidden ? "Show details" : "Hide details"}
    </Button>
  );
}
