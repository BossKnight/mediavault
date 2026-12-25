import { useRef, useState } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { CoverFrame } from "@/features/catalog/cover-frame";
import { getDisplayTitle, type CatalogEntry } from "@/types/media";

const FRAME_CLASS = "w-32 shrink-0 self-start sm:w-44";
const ARROW_CLASS =
  "focus-ring rounded-md p-2.5 text-muted-foreground hover:bg-surface-raised hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

/** An entry's cover, then the user's other photos of it, to swipe or step through. */
export function CoverGallery({ entry }: { entry: CatalogEntry }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const otherPhotos = entry.images.filter((photo) => photo.url !== entry.coverUrlOverride);
  // Each photo stands in for the cover, so it gets the same frame.
  const slides = [entry, ...otherPhotos.map((photo) => ({ ...entry, coverUrlOverride: photo.url }))];
  const frame = { sizes: "(min-width: 640px) 176px, 128px", className: "rounded-lg" };

  if (slides.length === 1) {
    return (
      <div className={FRAME_CLASS}>
        <CoverFrame entry={entry} priority {...frame} />
      </div>
    );
  }

  function show(index: number) {
    const strip = stripRef.current;
    strip?.scrollTo({ left: index * strip.clientWidth });
  }

  return (
    <div role="group" aria-label={`Photos of ${getDisplayTitle(entry)}`} className={FRAME_CLASS}>
      <div
        ref={stripRef}
        onScroll={({ currentTarget }) => setShown(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))}
        className="[scrollbar-width:none] flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-lg motion-safe:scroll-smooth"
      >
        {slides.map((slide, index) => (
          <div
            key={slide.coverUrlOverride ?? "cover"}
            role="img"
            aria-label={index === 0 ? "Cover" : `Photo ${index}`}
            className="w-full shrink-0 snap-center"
          >
            <CoverFrame entry={slide} priority={index === 0} {...frame} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous photo"
          disabled={shown === 0}
          onClick={() => show(shown - 1)}
          className={ARROW_CLASS}
        >
          <ChevronDown className="h-5 w-5 rotate-90" />
        </button>
        <span aria-live="polite" className="text-xs tabular-nums text-muted-foreground">
          {shown + 1} of {slides.length}
        </span>
        <button
          type="button"
          aria-label="Next photo"
          disabled={shown === slides.length - 1}
          onClick={() => show(shown + 1)}
          className={ARROW_CLASS}
        >
          <ChevronDown className="h-5 w-5 -rotate-90" />
        </button>
      </div>
    </div>
  );
}
