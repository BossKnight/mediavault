import type { ReactNode } from "react";
import { CatalogPageFrame } from "@/features/catalog/catalog-page-frame";

export default function VaultLayout({ children }: { children: ReactNode }) {
  return <CatalogPageFrame>{children}</CatalogPageFrame>;
}
