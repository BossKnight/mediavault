import { cookies } from "next/headers";
import { CatalogPageSkeleton } from "@/features/catalog/catalog-page-skeleton";
import { LAYOUT_COOKIE, readLayout } from "@/lib/catalog-params";

export default async function CatalogLoading() {
  const layout = readLayout((await cookies()).get(LAYOUT_COOKIE)?.value);
  return <CatalogPageSkeleton title="Your vault" layout={layout} />;
}
