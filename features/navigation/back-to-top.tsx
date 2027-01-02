"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp } from "@/components/ui/icons";

// The top still counts as in view until it is half a screen above the window.
const TOP_MARGIN = "50% 0px 0px 0px";

/** The page, with a button in the lower right corner that returns to its top once it's scrolled. */
export function BackToTop({ children }: { children: ReactNode }) {
  const topRef = useRef<HTMLSpanElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const top = topRef.current;
    if (!top) return;
    const observer = new IntersectionObserver(
      (changes) => setIsScrolled(!changes.at(-1)?.isIntersecting),
      { rootMargin: TOP_MARGIN },
    );
    observer.observe(top);
    return () => observer.disconnect();
  }, []);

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
      {isScrolled && (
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
