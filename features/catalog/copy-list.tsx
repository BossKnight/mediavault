import { type ReactNode, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { CopyRows } from "@/features/catalog/use-copy-rows";
import type { CopyFields } from "@/lib/copies";
import { MAX_COPIES } from "@/types/media";

type CopyFieldsRenderer = (copy: CopyFields, onChange: (copy: CopyFields) => void) => ReactNode;

const copyLabel = (rows: CopyRows["rows"], index: number) => (rows.length > 1 ? `Copy ${index + 1}` : "Your copy");

interface CopyGroupProps {
  label: string;
  // Left out where copies can't be removed.
  onRemove?: () => void;
  children: ReactNode;
}

function CopyGroup({ label, onRemove, children }: CopyGroupProps) {
  const labelId = useId();

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-surface-foreground">
          {label}
        </span>
        {onRemove && (
          <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove}>
            Remove
          </Button>
        )}
      </div>
      {children}
    </div>
  );
}

/** Every copy with its fields, and buttons to add and remove them. */
export function CopyList({ rows, changeCopy, removeCopy, addCopy, children }: CopyRows & { children: CopyFieldsRenderer }) {
  const addButtonRef = useRef<HTMLButtonElement>(null);

  function remove(key: number) {
    removeCopy(key);
    // The pressed button goes away with its row; keep focus in the editor.
    addButtonRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ key, copy }, index) => (
        <CopyGroup key={key} label={copyLabel(rows, index)} onRemove={() => remove(key)}>
          {children(copy, (changed) => changeCopy(key, changed))}
        </CopyGroup>
      ))}
      <Button
        ref={addButtonRef}
        type="button"
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={rows.length >= MAX_COPIES}
        onClick={addCopy}
      >
        {rows.length > 0 ? "Add another copy" : "Add a copy"}
      </Button>
    </div>
  );
}

/** More fields of the copies another tab lists. */
export function CopyListDetails({
  rows,
  changeCopy,
  children,
}: Pick<CopyRows, "rows" | "changeCopy"> & { children: CopyFieldsRenderer }) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ key, copy }, index) => (
        <CopyGroup key={key} label={copyLabel(rows, index)}>
          {children(copy, (changed) => changeCopy(key, changed))}
        </CopyGroup>
      ))}
    </div>
  );
}
