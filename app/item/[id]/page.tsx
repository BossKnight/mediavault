import type { Metadata } from "next";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { EntryPageContent } from "@/features/catalog/entry-page-content";
import { AppHeader } from "@/features/navigation/app-header";
import { CreditsFooter } from "@/features/navigation/credits-footer";
import { toCatalogEntry } from "@/lib/catalog";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { getCurrentUserId } from "@/lib/session";
import { getDisplayTitle } from "@/types/media";

interface ItemPageProps {
  params: Promise<{ id: string }>;
}

// Shared by the page and its title, so the entry is read once a request.
const loadItem = cache(async (id: string) => {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");

  const row = await loadOwnedEntry(id, userId);
  if (!row) notFound();
  return toCatalogEntry(row);
});

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const entry = await loadItem((await params).id);
  return { title: `${getDisplayTitle(entry)} | MediaVault` };
}

export default async function ItemPage({ params }: ItemPageProps) {
  const entry = await loadItem((await params).id);

  return (
    <>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <AppHeader section={entry.ownership === "WISHLIST" ? "/wishlist" : "/vault"} />
        <EntryPageContent key={entry.id} initialEntry={entry} />
      </main>
      <CreditsFooter className="max-w-3xl" />
    </>
  );
}
