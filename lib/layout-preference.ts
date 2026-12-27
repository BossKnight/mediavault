import { useState } from "react";
import { DETAILS_COOKIE, LAYOUT_COOKIE, readLayout } from "@/lib/catalog-params";
import type { CatalogLayout } from "@/types/media";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** A choice about how a page is set up, saving every change as the new default. */
export function useSavedChoice<Choice extends string>(cookie: string, initial: Choice, read: (value: string) => Choice) {
  const [choice, setChoiceState] = useState(() => {
    // "Back" restores the page as the server first rendered it, with the
    // choice from before any change made since.
    const saved = typeof document === "undefined" ? null : document.cookie.match(new RegExp(`(?:^|; )${cookie}=([^;]*)`));
    return saved ? read(saved[1] ?? "") : initial;
  });

  function setChoice(next: Choice) {
    setChoiceState(next);
    document.cookie = `${cookie}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  }

  return [choice, setChoice] as const;
}

/** The page's thumbnails, cards or list. */
export function useLayoutPreference(initialLayout: CatalogLayout) {
  return useSavedChoice(LAYOUT_COOKIE, initialLayout, readLayout);
}

/** Whether details stay beside the list on wide screens ("shown"), or open over it ("hidden"). */
export function useDetailsPreference(initialDetails: string) {
  return useSavedChoice(DETAILS_COOKIE, initialDetails, String);
}
