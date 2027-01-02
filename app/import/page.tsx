import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ImportView } from "@/features/import/import-view";
import { AppHeader } from "@/features/navigation/app-header";
import { CreditsFooter } from "@/features/navigation/credits-footer";
import { getCurrentUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Import a list | MediaVault" };

export default async function ImportPage() {
  if (!(await getCurrentUserId())) redirect("/login?next=/import");

  return (
    <>
      <main className="mx-auto max-w-3xl px-4 pb-10 pt-4 sm:pt-10 sm:px-6 lg:px-8">
        <AppHeader section="/vault" />
        <Link
          href="/vault"
          className="focus-ring rounded text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <span aria-hidden="true">← </span>Back to your vault
        </Link>
        <h1 className="mt-4 text-2xl font-semibold text-foreground">Import a list</h1>
        <p className="mb-8 mt-1 text-sm text-muted-foreground">Add many titles you own at once.</p>
        <div data-below-top-section>
          <ImportView />
        </div>
      </main>
      <CreditsFooter />
    </>
  );
}
