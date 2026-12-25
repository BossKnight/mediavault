import { useEffect, useRef, type RefObject } from "react";

// About two phone screens, so content is ready before it's scrolled to.
const MARGIN = "1500px 0px";

/** Calls `onNear` when the element is close to the screen, while `enabled`. */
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
    if (!enabled || !elementRef.current) return;
    const observer = new IntersectionObserver(
      ([change]) => {
        if (change?.isIntersecting) onNearRef.current();
      },
      { rootMargin: MARGIN },
    );
    observer.observe(elementRef.current);
    return () => observer.disconnect();
  }, [enabled]);

  return elementRef;
}
