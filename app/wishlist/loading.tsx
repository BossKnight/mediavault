import { cookies } from "next/headers";
import { CatalogPageSkeleton } from "@/features/catalog/catalog-page-skeleton";
import { DETAILS_COOKIE, LAYOUT_COOKIE, readLayout } from "@/lib/catalog-params";

export default async function WishlistLoading() {
  const saved = await cookies();
  const layout = readLayout(saved.get(LAYOUT_COOKIE)?.value);
  const detailsHidden = saved.get(DETAILS_COOKIE)?.value === "hidden";
  return <CatalogPageSkeleton title="Your wishlist" layout={layout} detailsHidden={detailsHidden} />;
}
