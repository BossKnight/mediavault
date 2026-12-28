import { NextResponse } from "next/server";
import { readListParams } from "@/app/api/catalog/list-params";
import { countOtherSections } from "@/lib/find-by-name";
import { getCurrentUserId } from "@/lib/session";

/**
 * How many titles a search finds in the other sections of one of the current user's lists.
 * `mediaType` is the section already searched. The vault asks this only after that section
 * found nothing, so an ordinary search costs no more than before.
 */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Without a search every title would match, and without a section there are no "other" ones.
  const { ownership, mediaType, q } = readListParams(new URL(request.url).searchParams);
  if (!q || !mediaType) {
    return NextResponse.json({ error: "Enter a search and the section you searched." }, { status: 400 });
  }

  return NextResponse.json({ matches: await countOtherSections(userId, { ownership, mediaType, q }) });
}
