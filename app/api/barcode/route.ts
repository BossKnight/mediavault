import { NextResponse } from "next/server";
import { refusalResponse } from "@/app/api/barcode/refusal-response";
import { withoutEanZero } from "@/lib/barcode-input";
import { withBooksAddedByTitle } from "@/lib/books-added-by-title";
import { readMediaTypeParam } from "@/lib/catalog-params";
import { findBarcode, readBarcodeParam } from "@/lib/find-barcode";
import { copiesWithBarcode } from "@/lib/owned-copies";
import { withSavedTitles } from "@/lib/saved-titles";
import { getCurrentUserId } from "@/lib/session";

/**
 * Resolves a scanned or manually-entered barcode to catalog search results,
 * in the same `{ results: UnifiedSearchResult[] }` shape /api/search
 * returns, so the client feeds the result straight into the existing
 * confirm/save flow, no separate save path needed.
 *
 * An ISBN-13/10 code (`code`) is a book barcode and resolves directly, no
 * `type` needed, unless `type=comic` files it as a graphic
 * novel or `type=manga` as a volume of a series. With `type=book`, an older
 * paperback's UPC and its 5-digit add-on work too, and can return several books. Any other
 * code is a general UPC/EAN, which doesn't encode a media type on its own, so
 * `type` is required: comics are looked up by the code itself, and the rest
 * by the product name it resolves to. A comic's code can return several
 * issues to choose from. A game comes with `game`: what its product name says,
 * and whether the first result is surely it.
 *
 * A book the user added by title comes first, with `ownedEntryId`, so its copy
 * can take the ISBN.
 *
 * A barcode that's on a copy in the vault isn't looked up: `ownedCopies` names
 * those copies instead.
 */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const code = readBarcodeParam(searchParams.get("code"));
  if (!code) {
    return NextResponse.json({ error: "Query parameter 'code' is required" }, { status: 400 });
  }

  const ownedCopies = await copiesWithBarcode(userId, withoutEanZero(code));
  if (ownedCopies.length > 0) return NextResponse.json({ results: [], ownedCopies });

  try {
    const { results, game } = await findBarcode(userId, code, readMediaTypeParam(searchParams.get("type")?.toUpperCase()));
    const [listed = []] = await withBooksAddedByTitle(userId, [results]);
    return NextResponse.json({ results: await withSavedTitles(userId, listed), game });
  } catch (error) {
    return refusalResponse(error);
  }
}
