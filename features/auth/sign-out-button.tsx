"use client";

import { Button } from "@/components/ui/button";
import { loadAuthClient, preloadAuthClient } from "@/lib/auth-client";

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
        await signOut({ callbackUrl: "/login" });
      }}
    >
      Sign out
    </Button>
  );
}
