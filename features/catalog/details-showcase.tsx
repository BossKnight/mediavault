import Image from "next/image";
import { type ReactNode, useState } from "react";
import { Check } from "@/components/ui/icons";
import { CoverGallery } from "@/features/catalog/cover-gallery";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { backdropLoader } from "@/lib/covers";
import { cn } from "@/lib/utils";
import { getDisplayCoverUrl, type CatalogEntry } from "@/types/media";

interface DetailsShowcaseProps {
  entry: CatalogEntry;
  // Whether it's a page of its own, rather than inside the vault's details pane or drawer.
  isPage: boolean;
  // Wide art across the top. Movies and TV only.
  backdropUrl?: string | null;
  actions: ReactNode;
  heading: ReactNode;
  // Beside the cover.
  facts: ReactNode;
  children: ReactNode;
}

// The pane and the drawer have 1.25rem of padding, which the backdrop covers. The
// drawer's close button sits above it.
const PANEL_CLASS = "-mx-5 -mb-5 min-h-full p-5 xl:-mt-5";
const PAGE_CLASS = "overflow-hidden rounded-card border border-border bg-surface p-4 sm:p-6";

/** A title's details over its own faded cover: a large heading, the cover beside its facts, then the rest. */
export function DetailsShowcase({ entry, isPage, backdropUrl, actions, heading, facts, children }: DetailsShowcaseProps) {
  return (
    <div
      className={cn(
        "relative isolate flex flex-col gap-5 text-surface-foreground [&_section>h3]:text-xl [&_section>h3]:font-bold [&_section>h3]:text-accent",
        isPage ? PAGE_CLASS : PANEL_CLASS,
      )}
    >
      <Backdrop key={getDisplayCoverUrl(entry)} entry={entry} />
      {backdropUrl && <BackdropBanner key={backdropUrl} url={backdropUrl} isPage={isPage} />}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2">{actions}</div>
      <div className="flex items-start justify-between gap-3">
        {heading}
        {entry.ownership === "OWNED" && (
          <span className="shrink-0 rounded-md bg-accent px-2.5 py-1.5 text-accent-foreground">
            <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
            <span className="sr-only">In your vault</span>
          </span>
        )}
      </div>
      <div className="flex gap-4">
        <CoverGallery entry={entry} />
        <div className="flex min-w-0 flex-1 flex-col gap-3 text-sm">{facts}</div>
      </div>
      {children}
    </div>
  );
}

/** Fades out at the bottom. Nothing is written over it, so its colors can't hurt contrast. */
function BackdropBanner({ url, isPage }: { url: string; isPage: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative [mask-image:linear-gradient(#000_55%,transparent)]",
        isPage ? "-mx-4 -mt-4 h-44 sm:-mx-6 sm:-mt-6 sm:h-72" : "-mx-5 -mt-5 h-44 sm:h-52",
      )}
    >
      <Image
        src={url}
        alt=""
        fill
        priority
        loader={backdropLoader}
        sizes={isPage ? "(min-width: 1024px) 1024px, 100vw" : "(min-width: 1024px) 704px, (min-width: 640px) 480px, 100vw"}
        onError={() => setFailed(true)}
        className="object-cover object-[center_25%]"
      />
    </div>
  );
}

/**
 * At 14%, text keeps WCAG AA contrast over any cover in both themes: 4.5:1 for
 * muted text, and 3:1 for the accent headings, which are large and bold.
 */
function Backdrop({ entry }: { entry: CatalogEntry }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <EntryCoverImage
        entry={entry}
        sizes="128px"
        onError={() => setFailed(true)}
        className="scale-105 object-cover opacity-[0.14] blur-sm"
      />
    </div>
  );
}
