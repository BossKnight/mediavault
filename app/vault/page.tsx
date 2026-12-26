import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/session";
import { fetchCatalogPage, fetchCatalogStats, type CatalogQueryParams } from "@/lib/catalog-query";
import { LAYOUT_COOKIE, readDescendingParam, readFilterChoices, readLayout, readSectionParam, readSectionSort } from "@/lib/catalog-params";
import { CatalogView } from "@/features/catalog/catalog-view";
import { AppHeader } from "@/features/navigation/app-header";
import { CreditsFooter } from "@/features/navigation/credits-footer";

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
  const layout = readLayout((await cookies()).get(LAYOUT_COOKIE)?.value);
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
    fetchCatalogStats(userId, "OWNED"),
  ]);

  return (
    <>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 xl:max-w-[96rem]">
        <AppHeader />

        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-foreground">Your vault</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Movies, TV shows, games, books, comics, and manga you own.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-x-6 gap-y-2 text-sm font-medium sm:flex-row">
            <Link href="/scan" prefetch={false} className="focus-ring rounded text-accent hover:text-accent-hover">
              Scan barcodes
            </Link>
            <Link href="/import" prefetch={false} className="focus-ring rounded text-accent hover:text-accent-hover">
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
          />
        </Suspense>
      </main>
      <CreditsFooter className="xl:max-w-[96rem]" />
    </>
  );
}
