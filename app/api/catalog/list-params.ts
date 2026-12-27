import { readDescendingParam, readFilterChoices, readMediaTypeParam, readSortParam } from "@/lib/catalog-params";
import type { CatalogQueryParams } from "@/lib/catalog-query";

/** The list a request asks for. Anything it doesn't recognize is left out. */
export function readListParams(searchParams: URLSearchParams): CatalogQueryParams {
  const mediaType = readMediaTypeParam(searchParams.get("mediaType"));
  const sort = readSortParam(searchParams.get("sort"));
  return {
    ownership: searchParams.get("ownership") === "WISHLIST" ? "WISHLIST" : "OWNED",
    mediaType,
    choices: mediaType && readFilterChoices((key) => searchParams.get(key), mediaType),
    q: searchParams.get("q")?.trim() || undefined,
    sort,
    descending: readDescendingParam(searchParams.get("dir"), sort),
  };
}
