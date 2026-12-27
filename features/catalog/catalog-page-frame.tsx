import type { ReactNode } from "react";
import { VAULT_WIDTH } from "@/features/catalog/vault-layout";
import { AppHeader } from "@/features/navigation/app-header";
import { cn } from "@/lib/utils";

/**
 * The top bar above the vault and wishlist, for their layout.tsx files. Next
 * only skips code a page already has when a layout loaded it, so a header in
 * both the page and its loading screen would download twice.
 */
export function CatalogPageFrame({ children }: { children: ReactNode }) {
  return (
    <>
      {/* The page and its loading screen use the same width and side padding, so the bar lines up with them. */}
      <div className={cn("mx-auto px-4 pt-4 sm:px-6 sm:pt-10 lg:px-8", VAULT_WIDTH)}>
        <AppHeader />
      </div>
      {children}
    </>
  );
}
