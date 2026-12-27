import { isSameList } from "@/features/catalog/book-fields";
import { formatCoverDate } from "@/lib/publication-facts";
import { EDITABLE_JOBS, type CatalogEntry, type CreatorCorrections } from "@/types/media";

/** Corrections to a comic or manga's details, as the API takes them. An empty list follows the automatic one. */
export interface ComicCorrections {
  storyTitleOverride: string | null;
  issueNumberOverride: string | null;
  coverDateOverride: string | null;
  publisherOverride: string | null;
  imprintOverride: string | null;
  charactersOverride: string[];
  creatorsOverride: CreatorCorrections;
  genresOverride: string[];
  seriesGroup: string | null;
}

type Comic = CatalogEntry["mediaItem"]["comic"];

const toText = (comic: Comic) => ({
  storyTitle: comic?.storyTitle ?? "",
  issueNumber: comic?.issueNumber ?? "",
  // The month alone, as printed on the cover.
  coverDate: comic?.coverDate ? formatCoverDate(comic.coverDate) : "",
  comicPublisher: comic?.publisher ?? "",
  imprint: comic?.imprint ?? "",
  characters: comic?.characters ?? [],
});

/** A comic or manga's own fields as the form edits them. Empty for everything else. */
export const readComicFields = ({ mediaItem, creatorsOverride = {}, seriesGroup }: CatalogEntry) => ({
  ...toText(mediaItem.comic),
  creators: creatorsOverride,
  seriesGroup: seriesGroup ?? "",
});

/** What the provider says, before any correction. */
export const automaticComicFields = ({ mediaItem, automaticDetails }: CatalogEntry) =>
  toText(automaticDetails?.comic === undefined ? mediaItem.comic : automaticDetails.comic);

/** A job without names follows the provider's again. */
const namedJobs = (creators: CreatorCorrections): CreatorCorrections =>
  Object.fromEntries(EDITABLE_JOBS.flatMap((job) => (creators[job]?.length ? [[job, creators[job]]] : [])));

/** A field left blank, or matching the provider's, keeps following it. */
export function toComicCorrections(
  fields: ReturnType<typeof readComicFields> & { shortGenres: string[] },
  entry: CatalogEntry,
): ComicCorrections {
  const automatic = automaticComicFields(entry);
  const automaticGenres = entry.automaticDetails?.shortGenres ?? entry.shortGenres ?? [];
  const correct = (field: Exclude<keyof typeof automatic, "characters">) => {
    const value = fields[field].trim();
    return value === automatic[field] ? null : value || null;
  };
  return {
    storyTitleOverride: correct("storyTitle"),
    issueNumberOverride: correct("issueNumber"),
    coverDateOverride: correct("coverDate"),
    publisherOverride: correct("comicPublisher"),
    imprintOverride: correct("imprint"),
    charactersOverride: isSameList(fields.characters, automatic.characters) ? [] : fields.characters,
    creatorsOverride: namedJobs(fields.creators),
    genresOverride: isSameList(fields.shortGenres, automaticGenres) ? [] : fields.shortGenres,
    seriesGroup: fields.seriesGroup.trim() || null,
  };
}
