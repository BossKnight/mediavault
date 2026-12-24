import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SignInAgainLink } from "@/components/ui/error-message";
import { Loader, Refresh } from "@/components/ui/icons";
import { refreshEntry } from "@/features/catalog/entry-requests";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/session-expired";
import type { CatalogEntry } from "@/types/media";

interface RefreshDetailsButtonProps {
  entryId: string;
  onRefreshed: (entry: CatalogEntry) => void;
}

/** Fetches the title's details again, and says how it went beside the button. */
export function RefreshDetailsButton({ entryId, onRefreshed }: RefreshDetailsButtonProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleRefresh() {
    setRefreshing(true);
    setMessage(null);
    const result = await refreshEntry(entryId);
    setRefreshing(false);
    setMessage(result.error ?? "Details updated.");
    if (result.error === undefined) onRefreshed(result.entry);
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={refreshing}>
        {refreshing ? (
          <Loader className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Refresh className="h-4 w-4" aria-hidden="true" />
        )}
        {refreshing ? "Refreshing..." : "Refresh details"}
      </Button>
      {/* Always mounted so the result is announced when it appears. */}
      <p role="status" className="text-xs text-muted-foreground">
        {message}
        {message === SESSION_EXPIRED_MESSAGE && (
          <>
            {" "}
            <SignInAgainLink />
          </>
        )}
      </p>
    </>
  );
}
