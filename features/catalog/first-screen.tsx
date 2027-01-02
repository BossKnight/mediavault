"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";

/** How many covers a phone's first screen can show: in even rows, or in rows of mixed shapes, which fit more. */
export const FIRST_SCREEN_COVERS = { even: 12, mixed: 18 };

const isOnScreen = (image: HTMLImageElement) => {
  // A hidden image, such as one in the table phones don't show, has no box.
  const [box] = image.getClientRects();
  return box !== undefined && box.top < window.innerHeight && box.bottom > 0;
};

const hasLoadedScreen = (frame: HTMLElement) =>
  [...frame.querySelectorAll("img")].filter(isOnScreen).every((image) => image.complete);

interface FirstScreenProps {
  // Whether the titles inside are about to be replaced.
  isLoading: boolean;
  // Called each time a list's covers on screen have all loaded.
  onLoaded: () => void;
  children: ReactNode;
}

/**
 * Gives the covers on a list's first screen the whole connection. On phones, tiles marked `waits` (see CoverTile)
 * keep their covers hidden until these have loaded, because browsers don't download a hidden lazy image.
 */
export function FirstScreen({ isLoading, onLoaded, children }: FirstScreenProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [isHolding, setIsHolding] = useState(true);
  const handleLoaded = useEffectEvent(onLoaded);

  useEffect(() => {
    const frame = frameRef.current;
    if (isLoading || !frame) return;
    const watching = new AbortController();
    const release = () => setIsHolding(false);
    const check = () => {
      if (!hasLoadedScreen(frame)) return;
      watching.abort();
      release();
      handleLoaded();
    };
    // Images don't bubble these events, so they're caught on the way down. A cover that fails counts as done.
    const options = { capture: true, signal: watching.signal };
    frame.addEventListener("load", check, options);
    frame.addEventListener("error", check, options);
    // Someone who scrolls without waiting needs the covers below now.
    window.addEventListener("scroll", release, { once: true, passive: true, signal: watching.signal });
    check();
    return () => watching.abort();
  }, [isLoading]);

  return (
    <div ref={frameRef} data-holding-covers={isHolding || undefined} className="group/covers">
      {children}
    </div>
  );
}
