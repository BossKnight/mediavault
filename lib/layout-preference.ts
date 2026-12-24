import { useState } from "react";
import { LAYOUT_COOKIE, readLayout } from "@/lib/catalog-params";
import type { CatalogLayout } from "@/types/media";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function readSavedLayout(): CatalogLayout | null {
  const value = document.cookie.match(new RegExp(`(?:^|; )${LAYOUT_COOKIE}=([^;]*)`))?.[1];
  return value === undefined ? null : readLayout(value);
}

/** The page's thumbnails/list layout, saving every change as the new default. */
export function useLayoutPreference(initialLayout: CatalogLayout) {
  const [layout, setLayoutState] = useState(() => {
    // "Back" restores the page as the server first rendered it, with the
    // layout from before any change made since.
    const saved = typeof document === "undefined" ? null : readSavedLayout();
    return saved ?? initialLayout;
  });

  function setLayout(next: CatalogLayout) {
    setLayoutState(next);
    document.cookie = `${LAYOUT_COOKIE}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  }

  return [layout, setLayout] as const;
}
