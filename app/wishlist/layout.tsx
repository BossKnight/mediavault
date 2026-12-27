import type { ReactNode } from "react";
import { CatalogPageFrame } from "@/features/catalog/catalog-page-frame";

export default function WishlistLayout({ children }: { children: ReactNode }) {
  return <CatalogPageFrame>{children}</CatalogPageFrame>;
}
