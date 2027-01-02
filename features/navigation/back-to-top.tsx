"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp } from "@/components/ui/icons";

function watchPosition(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

// Looked up each time, because this stays mounted while the page inside it changes.
function isTopSectionGone() {
  const content = document.querySelector("[data-below-top-section]");
  return content !== null && content.getBoundingClientRect().top < 0;
}

/**
 * The page, with a button in the lower right corner of the window that returns to its top. It shows once everything
 * above the element marked `data-below-top-section` has scrolled away, and never on a page without one.
 */
export function BackToTop({ children }: { children: ReactNode }) {
  const topRef = useRef<HTMLSpanElement>(null);
  const isTopGone = useSyncExternalStore(watchPosition, isTopSectionGone, () => false);

  function returnToTop() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The button is about to disappear, which would leave keyboard users at the bottom of the page.
    topRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }

  return (
    <>
      <span ref={topRef} tabIndex={-1} className="sr-only left-0 top-0 m-0">
        Top of page
      </span>
      {children}
      {isTopGone && (
        <Button
          variant="secondary"
          aria-label="Back to top"
          onClick={returnToTop}
          className="fixed bottom-4 right-4 z-30 h-12 w-12 rounded-full px-0 shadow-lg motion-safe:animate-rise"
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </Button>
      )}
    </>
  );
}
