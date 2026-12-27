import { useState } from "react";
import Image from "next/image";
import { comicAge, languageName, publicationDates } from "@/lib/publication-facts";
import type { CatalogEntry } from "@/types/media";

// Books filed under Comics can have a long list of subjects.
const MAX_GENRES = 3;

interface PublicationFactsProps {
  entry: CatalogEntry;
  // Manga only.
  volumeCount: number | undefined;
}

/** When, by whom and in what form a comic or manga was published. Leaves out whatever isn't known. */
export function PublicationFacts({ entry, volumeCount }: PublicationFactsProps) {
  const { mediaItem, copies } = entry;
  const { comic, genres, title } = mediaItem;
  const dates = publicationDates(mediaItem);
  const firstSold = comic?.coverDate ?? mediaItem.releaseDate;
  const isSingleIssue = Boolean(comic?.issueNumber) && title.endsWith(`#${comic?.issueNumber}`);
  const formats = [...new Set(copies.flatMap(({ format }) => format ?? []))];

  return (
    <>
      {dates.length > 0 && (
        <dl className="font-medium">
          {dates.map(({ label, date }) => (
            <div key={label}>
              <dt className="inline font-bold">{label}:</dt> <dd className="inline">{date}</dd>
            </div>
          ))}
        </dl>
      )}
      {comic?.publisher && <Publisher name={comic.publisher} imprint={comic.imprint} logoUrl={comic.publisherLogoUrl} />}
      <FactLine
        facts={[
          isSingleIssue && firstSold && comicAge(firstSold),
          comic?.seriesStatus,
          comic?.language && languageName(comic.language),
          comic?.minAge && `Ages ${comic.minAge}+`,
          genres.slice(0, MAX_GENRES).join(", "),
        ]}
      />
      <FactLine
        facts={[
          formats.join(", "),
          comic?.pageCount && `${comic.pageCount} pages`,
          volumeCount && `${volumeCount} ${volumeCount === 1 ? "volume" : "volumes"}`,
        ]}
      />
    </>
  );
}

interface PublisherProps {
  name: string;
  imprint: string | null | undefined;
  logoUrl: string | null | undefined;
}

function Publisher({ name, imprint, logoUrl }: PublisherProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1.5">
      {logoUrl && logoUrl !== failedUrl && (
        // Logos come in any shape, are drawn for a white page, and are sometimes transparent.
        <Image
          src={logoUrl}
          alt=""
          width={80}
          height={80}
          onError={() => setFailedUrl(logoUrl)}
          className="h-auto max-h-20 w-20 rounded-md bg-white object-contain"
        />
      )}
      <span>{name}</span>
      {imprint && <span>{imprint} imprint</span>}
    </div>
  );
}

function FactLine({ facts }: { facts: (string | number | false | null | undefined)[] }) {
  const known = facts.filter(Boolean);
  if (known.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-y-1">
      {known.map((fact) => (
        <li key={fact as string} className="after:mx-2 after:opacity-60 after:content-['|'] last:after:content-none">
          {fact}
        </li>
      ))}
    </ul>
  );
}
