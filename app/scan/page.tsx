import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ScanView } from "@/features/scan/scan-view";
import { AppHeader } from "@/features/navigation/app-header";
import { CreditsFooter } from "@/features/navigation/credits-footer";
import { SCAN_CHOICE_COOKIE } from "@/lib/scan-choice";
import { listScans } from "@/lib/scans";
import { getCurrentUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Scan barcodes | MediaVault" };

export default async function ScanPage() {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login?next=/scan");

  const savedChoice = (await cookies()).get(SCAN_CHOICE_COOKIE)?.value;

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
        <h1 className="mt-4 text-2xl font-semibold text-foreground">Scan barcodes</h1>
        <p className="mb-8 mt-1 text-sm text-muted-foreground">
          Add what you scan to your vault, or check whether you already own it.
        </p>
        <div data-below-top-section>
          <ScanView initialScans={await listScans(userId)} savedChoice={savedChoice} />
        </div>
      </main>
      <CreditsFooter />
    </>
  );
}
