import { unstable_cache } from "next/cache";
import { fetchCatalogStats, fetchSectionStats, toCatalogStats } from "@/lib/catalog-query";
import { prisma } from "@/lib/prisma";
import { hasPublisher, MEDIA_TYPES, type CatalogStats, type MediaType, type OwnershipStatus } from "@/types/media";

type Fingerprints = Partial<Record<MediaType, string>>;

/**
 * A short code for each of a user's sections that differs whenever anything its counts read has
 * changed. Postgres gives a row a new `xmin` on every write, so this notices any save, daily job or
 * manual fix without each of them having to clear a cache. Only the codes leave the database.
 */
async function readFingerprints(userId: string): Promise<Fingerprints> {
  const rows = await prisma.$queryRaw<{ mediaType: MediaType; fingerprint: string }[]>`
    SELECT item."mediaType"::text AS "mediaType",
           count(*) || ':' || sum(hashtextextended(
             concat_ws('|', entry.id, entry.xmin, item.xmin, comic.xmin, copies.versions), 0
           ))::text AS fingerprint
    FROM "UserMediaProgress" entry
    JOIN "MediaItem" item ON item.id = entry."mediaItemId"
    LEFT JOIN "ComicDetail" comic ON comic."mediaItemId" = item.id
    -- Adding or removing a copy doesn't always touch its entry.
    LEFT JOIN LATERAL (
      SELECT string_agg(id || ':' || xmin::text, ',' ORDER BY id) AS versions
      FROM "Copy" WHERE "progressId" = entry.id
    ) copies ON true
    WHERE entry."userId" = ${userId}
    GROUP BY item."mediaType"`;
  return Object.fromEntries(rows.map(({ mediaType, fingerprint }) => [mediaType, fingerprint]));
}

/** A comic's or manga's series is named after both sections together, so a change to either counts for both. */
function sectionFingerprint(fingerprints: Fingerprints, mediaType: MediaType): string {
  const sources = hasPublisher(mediaType) ? MEDIA_TYPES.filter(hasPublisher) : [mediaType];
  return sources.map((source) => fingerprints[source] ?? "empty").join("/");
}

/**
 * The same counts as `fetchCatalogStats`, recounting only the sections that changed since they were
 * last saved. Every vault visit and save asks for these, and counting loads whole sections, which
 * uses up Neon's monthly data transfer.
 */
export async function loadCatalogStats(userId: string, ownership: OwnershipStatus): Promise<CatalogStats> {
  // Saved counts outlive a deploy, so another version's must never match. Without a version, as in
  // development, nothing is saved.
  const appVersion = process.env.VERCEL_GIT_COMMIT_SHA;
  if (!appVersion) return fetchCatalogStats(userId, ownership);

  // Read before counting: a save in between leaves its counts under the old code, which is never
  // asked for again, rather than old counts under the new one.
  const fingerprints = await readFingerprints(userId);
  return toCatalogStats((mediaType) => {
    const key = [appVersion, userId, ownership, mediaType, sectionFingerprint(fingerprints, mediaType)];
    // Next.js adds the function's source text to the key, and each route's bundle spells an arrow function
    // differently. A bound one always reads "[native code]", so the pages and /api/catalog/stats share counts.
    const countSection = fetchSectionStats.bind(null, userId, { ownership, mediaType });
    return unstable_cache(countSection, ["section-stats", ...key])();
  });
}
