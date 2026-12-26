import { Button } from "@/components/ui/button";
import { CollapsedSection } from "@/features/import/review-section";
import type { ScanItem } from "@/features/scan/scan-item";
import { MEDIA_TYPE_LABELS, platformName } from "@/types/media";

// The latest are the ones someone may want to take back.
const MAX_SHOWN = 20;

interface WaitingScansProps {
  items: ScanItem[];
  onRemove: (id: string) => void;
}

/** Scans that haven't been looked up yet, newest first. */
export function WaitingScans({ items, onRemove }: WaitingScansProps) {
  const hidden = items.length - MAX_SHOWN;

  return (
    <CollapsedSection title="Waiting to be looked up" count={items.length}>
      {items.slice(-MAX_SHOWN).reverse().map(({ scan }) => (
        <li key={scan.id} className="flex items-center justify-between gap-3 py-2">
          <p className="min-w-0 text-sm text-foreground">
            {scan.code}
            <span className="text-muted-foreground">
              {" · "}
              {[MEDIA_TYPE_LABELS[scan.mediaType], scan.format && platformName(scan.format)].filter(Boolean).join(" · ")}
            </span>
          </p>
          <Button size="sm" variant="ghost" aria-label={`Remove ${scan.code}`} onClick={() => onRemove(scan.id)}>
            Remove
          </Button>
        </li>
      ))}
      {hidden > 0 && <li className="py-2 text-sm text-muted-foreground">And {hidden} scanned earlier</li>}
    </CollapsedSection>
  );
}
