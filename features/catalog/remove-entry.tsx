import { useState } from "react";
import { Button } from "@/components/ui/button";

interface RemoveEntryProps {
  // "vault" or "wishlist".
  list: string;
  removing: boolean;
  onRemove: () => void;
}

/** Removes an entry once the user confirms. */
export function RemoveEntry({ list, removing, onRemove }: RemoveEntryProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button variant="danger" size="sm" onClick={() => setConfirming(true)} className="self-start sm:self-auto">
        Remove
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Remove from your {list}?</span>
      <Button variant="danger" size="sm" onClick={onRemove} disabled={removing}>
        {removing ? "Removing..." : "Confirm"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={removing}>
        Keep it
      </Button>
    </div>
  );
}
