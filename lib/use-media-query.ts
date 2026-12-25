import { useCallback, useSyncExternalStore } from "react";

/** Whether a CSS media query matches. Always false on the server and in the first render. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Whether this is a computer: a mouse or trackpad, however narrow the window.
 * Phones and tablets match neither part of the query.
 */
export function useIsDesktop(): boolean {
  return useMediaQuery("(hover: hover) and (pointer: fine)");
}
