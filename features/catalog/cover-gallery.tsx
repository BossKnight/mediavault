import { useRef, useState } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { CoverFrame } from "@/features/catalog/cover-frame";
import { coverShape } from "@/features/catalog/cover-shape";
import { getDisplayBox, getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

const FRAME = {
  className: "w-32 shrink-0 self-start sm:w-44",
  // The same width on phones as the faded cover behind the details, so one download serves both.
  sizes: "(min-width: 640px) 176px, 128px",
};
// A box wider than it is tall would be tiny at that width.
const WIDE_FRAME = {
  className: "w-40 shrink-0 self-start sm:w-52",
  sizes: "(min-width: 640px) 208px, 160px",
};
const ARROW_CLASS =
  "focus-ring rounded-md p-2.5 text-muted-foreground hover:bg-surface-raised hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

interface Slide {
  label: string;
  // The entry as if this were its only cover.
  entry: CatalogEntry;
}

/** The cover, a game's boxes on its other platforms, then the user's other photos. */
function gallerySlides(entry: CatalogEntry): Slide[] {
  const cover = getDisplayBox(entry);
  const boxes = (entry.boxes ?? []).filter((box) => box.platform !== cover?.platform);
  const photos = entry.images.filter((photo) => photo.url !== entry.coverUrlOverride);
  return [
    { label: "Cover", entry },
    ...boxes.map(({ platform }) => ({
      label: `${platformName(platform)} box`,
      entry: { ...entry, coverUrlOverride: null, boxPlatform: platform },
    })),
    ...photos.map(({ url }, index) => ({ label: `Photo ${index + 1}`, entry: { ...entry, coverUrlOverride: url } })),
  ];
}

/** An entry's cover, then its other boxes and the user's photos of it, to swipe or step through. */
export function CoverGallery({ entry }: { entry: CatalogEntry }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const slides = gallerySlides(entry);
  const { className: frameClass, sizes } = coverShape(entry) > 1.2 ? WIDE_FRAME : FRAME;
  const frame = { sizes, className: "rounded-lg" };

  if (slides.length === 1) {
    return (
      <div className={frameClass}>
        <CoverFrame entry={entry} priority {...frame} />
      </div>
    );
  }

  function show(index: number) {
    const strip = stripRef.current;
    strip?.scrollTo({ left: index * strip.clientWidth });
  }

  return (
    <div role="group" aria-label={`Photos of ${getDisplayTitle(entry)}`} className={frameClass}>
      <div
        ref={stripRef}
        onScroll={({ currentTarget }) => setShown(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))}
        className="[scrollbar-width:none] flex items-center snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-lg motion-safe:scroll-smooth"
      >
        {slides.map(({ label, entry: slide }, index) => (
          <div
            key={label}
            role="img"
            aria-label={label}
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
