import { useEffect, useRef, type RefObject } from "react";

// About two phone screens, so content is ready before it's scrolled to.
const MARGIN = "1500px 0px";

/**
 * Calls `onNear` when the element is close to the screen, while `enabled`. An
 * element with `display: contents` has no place of its own, so its children
 * are watched instead.
 */
export function useNearViewport<ElementType extends Element>(
  enabled: boolean,
  onNear: () => void,
): RefObject<ElementType | null> {
  const elementRef = useRef<ElementType>(null);
  const onNearRef = useRef(onNear);

  useEffect(() => {
    onNearRef.current = onNear;
  }, [onNear]);

  useEffect(() => {
    const element = elementRef.current;
    if (!enabled || !element) return;
    const observer = new IntersectionObserver(
      (changes) => {
        if (changes.some(({ isIntersecting }) => isIntersecting)) onNearRef.current();
      },
      { rootMargin: MARGIN },
    );
    const hasPlace = getComputedStyle(element).display !== "contents";
    const watched = hasPlace ? [element] : [...element.children];
    watched.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [enabled]);

  return elementRef;
}
