import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/session";
import { fetchCatalogPage, type CatalogQueryParams } from "@/lib/catalog-query";
import { loadCatalogStats } from "@/lib/catalog-stats";
import { DETAILS_COOKIE, LAYOUT_COOKIE, readDescendingParam, readFilterChoices, readLayout, readSectionParam, readSectionSort } from "@/lib/catalog-params";
import { CatalogView } from "@/features/catalog/catalog-view";
import { VAULT_WIDTH } from "@/features/catalog/vault-layout";
import { AppHeader } from "@/features/navigation/app-header";
import { CreditsFooter } from "@/features/navigation/credits-footer";
import { cn } from "@/lib/utils";

interface CatalogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");

  const sp = await searchParams;
  const saved = await cookies();
  const layout = readLayout(saved.get(LAYOUT_COOKIE)?.value);
  const section = readSectionParam(firstValue(sp.type));
  const sort = readSectionSort(firstValue(sp.sort), "OWNED", section);
  const params: CatalogQueryParams = {
    ownership: "OWNED",
    mediaType: section,
    choices: readFilterChoices((key) => firstValue(sp[key]), section),
    q: firstValue(sp.q)?.trim() || undefined,
    sort,
    descending: readDescendingParam(firstValue(sp.dir), sort),
  };

  // Fetched together, not chained: neither depends on the other's result.
  const [page, stats] = await Promise.all([
    fetchCatalogPage(userId, params),
    loadCatalogStats(userId, "OWNED"),
  ]);

  return (
    <>
      <main className={cn("mx-auto px-4 pb-10 pt-4 sm:pt-10 sm:px-6 lg:px-8", VAULT_WIDTH)}>
        <AppHeader />

        <div className="mb-4 flex items-center justify-between gap-4 sm:mb-8">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold sm:text-2xl text-foreground">Your vault</h1>
            <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
              Movies, TV shows, games, books, comics, and manga you own.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-x-4 text-sm font-medium sm:gap-x-6">
            <Link href="/scan" prefetch={false} className="focus-ring rounded py-2 text-accent hover:text-accent-hover">
              Scan barcodes
            </Link>
            <Link href="/import" prefetch={false} className="focus-ring rounded py-2 text-accent hover:text-accent-hover">
              Import a list
            </Link>
          </div>
        </div>

        <Suspense fallback={null}>
          <CatalogView
            ownership="OWNED"
            initialEntries={page.entries}
            initialNextCursor={page.nextCursor}
            initialFilters={page.filters}
            initialStats={stats}
            initialLayout={layout}
            initialDetails={saved.get(DETAILS_COOKIE)?.value}
          />
        </Suspense>
      </main>
      <CreditsFooter className={VAULT_WIDTH} />
    </>
  );
}
