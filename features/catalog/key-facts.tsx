import { useState } from "react";
import { Button } from "@/components/ui/button";
import { KEY_CATEGORIES, KEY_CATEGORY_LABELS, type KeyReason } from "@/types/media";

// A first issue can introduce its whole cast, which would bury the rest.
const MAX_PER_CATEGORY = 5;

/** Why collectors look for a comic: first appearances, deaths and so on. Nothing for an ordinary issue. */
export function KeyFacts({ keyReasons }: { keyReasons: KeyReason[] }) {
  const [showAll, setShowAll] = useState(false);
  if (keyReasons.length === 0) return null;

  const groups = KEY_CATEGORIES.map((category) => ({
    category,
    reasons: keyReasons.filter((reason) => reason.category === category),
  })).filter(({ reasons }) => reasons.length > 0);
  const isLong = groups.some(({ reasons }) => reasons.length > MAX_PER_CATEGORY);

  return (
    <section aria-label="Key facts" className="flex flex-col gap-3 rounded-lg bg-surface-raised px-4 py-3 text-sm">
      <h3 className="font-semibold text-surface-foreground">Key facts</h3>
      <dl className="flex flex-col gap-3">
        {groups.map(({ category, reasons }) => (
          <div key={category} className="flex flex-col gap-0.5">
            <dt className="text-xs font-medium text-muted-foreground">{KEY_CATEGORY_LABELS[category]}</dt>
            {(showAll ? reasons : reasons.slice(0, MAX_PER_CATEGORY)).map(({ description }) => (
              <dd key={description} className="text-surface-foreground">
                {description}
              </dd>
            ))}
          </div>
        ))}
      </dl>
      {isLong && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={showAll}
          onClick={() => setShowAll((current) => !current)}
          className="-ml-3 self-start"
        >
          {showAll ? "Show fewer" : `Show all ${keyReasons.length}`}
        </Button>
      )}
    </section>
  );
}
