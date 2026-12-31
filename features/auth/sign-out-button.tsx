"use client";

import { Button } from "@/components/ui/button";
import { clearAddDraft } from "@/lib/add-draft";
import { loadAuthClient, preloadAuthClient } from "@/lib/auth-client";
import { clearRecentBarcodes } from "@/lib/recent-barcodes";

export function SignOutButton({ isMenuItem = false }: { isMenuItem?: boolean }) {
  return (
    <Button
      variant={isMenuItem ? "ghost" : "secondary"}
      size="sm"
      className={isMenuItem ? "h-11 w-full justify-start text-surface-foreground" : "shrink-0 whitespace-nowrap"}
      onPointerEnter={preloadAuthClient}
      onFocus={preloadAuthClient}
      onClick={async () => {
        const { signOut } = await loadAuthClient();
        // First, because signing out leaves the page.
        clearAddDraft();
        clearRecentBarcodes();
        await signOut({ callbackUrl: "/login" });
      }}
    >
      Sign out
    </Button>
  );
}
