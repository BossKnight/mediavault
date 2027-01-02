import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/icons";
import type { OwnershipCheck } from "@/features/scan/use-ownership-check";
import { cn } from "@/lib/utils";
import type { OwnershipAnswer, OwnershipVerdict } from "@/types/scan";

const PANEL_TONES: Record<OwnershipVerdict, string> = {
  owned: "border-success/40 bg-success-muted text-success-muted-foreground",
  part: "border-warning/40 bg-warning-muted text-warning-muted-foreground",
  maybe: "border-warning/40 bg-warning-muted text-warning-muted-foreground",
  missing: "border-border bg-surface-raised text-surface-foreground",
  unknown: "border-border bg-surface-raised text-surface-foreground",
};

const HEADINGS: Record<Exclude<OwnershipVerdict, "part">, string> = {
  owned: "You own this",
  maybe: "You may own this",
  missing: "Not in your vault",
  unknown: "Barcode not recognized",
};

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const headingOf = ({ verdict, missingPart }: OwnershipAnswer) =>
  verdict === "part" ? `You don’t have ${lowerFirst(missingPart ?? "this part")}` : HEADINGS[verdict];

/** What to compare before trusting the answer. */
function adviceOf({ verdict, scanned }: OwnershipAnswer): string | null {
  if (verdict === "maybe") return scanned && `You scanned ${scanned}. Check that it’s the same one.`;
  if (verdict === "missing") return scanned && `You scanned ${scanned}. Not the right title? Search your vault instead.`;
  if (verdict === "unknown") return "Search your vault by title instead.";
  return null;
}

function Answer({ answer }: { answer: OwnershipAnswer }) {
  const { verdict, titles, wanted } = answer;
  const advice = adviceOf(answer);
  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border p-4", PANEL_TONES[verdict])}>
      <p className="text-xl font-semibold">{headingOf(answer)}</p>
      {titles.length > 0 && (
        <ul className="flex flex-col gap-2">
          {titles.map(({ title, copies }, index) => (
            <li key={`${title}-${index}`} className="min-w-0 break-words">
              <p className="font-medium">{title}</p>
              {copies.length > 0 && <p className="text-sm">{copies.join(", ")}</p>}
            </li>
          ))}
        </ul>
      )}
      {wanted.length > 0 && <p className="text-sm font-medium">On your wishlist: {wanted.join(", ")}</p>}
      {advice && <p className="text-sm">{advice}</p>}
    </div>
  );
}

interface OwnershipResultProps {
  check: OwnershipCheck;
  onRetry: (code: string) => void;
}

/** The answer to "Do I own it?", large enough to read at arm's length. */
export function OwnershipResult({ check, onRetry }: OwnershipResultProps) {
  return (
    // Always mounted, so screen readers announce each answer.
    <div role="status" className="empty:hidden">
      {check.state === "checking" && (
        <p className="flex items-center gap-2 rounded-lg border border-border p-4 text-sm text-muted-foreground">
          <Loader className="h-4 w-4" />
          Checking {check.code}...
        </p>
      )}
      {check.state === "answered" && <Answer answer={check.answer} />}
      {check.state === "failed" && (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border p-4">
          <p className="text-sm text-danger">{check.message}</p>
          {check.canRetry && (
            <Button size="sm" variant="secondary" onClick={() => onRetry(check.code)}>
              Try again
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
