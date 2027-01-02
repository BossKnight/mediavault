import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChangelogCard } from "@/features/changelog/changelog-card";
import { RecentChanges } from "@/features/changelog/recent-changes";
import { AppHeader } from "@/features/navigation/app-header";
import { getPublishedDays } from "@/lib/changelog";
import { CHANGELOG_ENTRIES } from "@/lib/changelog-entries";
import { getCurrentUserId } from "@/lib/session";

export const metadata: Metadata = { title: "What’s new | MediaVault" };

export default async function ChangelogPage() {
  if (!(await getCurrentUserId())) redirect("/login?next=/changelog");

  const days = getPublishedDays(CHANGELOG_ENTRIES);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-4 sm:pt-10 sm:px-6 lg:px-8">
      <AppHeader />
      <h1 className="text-2xl font-semibold text-foreground">What’s new</h1>
      <p className="mb-8 mt-1 text-sm text-muted-foreground">The latest updates to MediaVault.</p>
      <div data-below-top-section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-6">
          {days.map((day) => (
            <ChangelogCard key={day.date} day={day} />
          ))}
        </div>
        <RecentChanges days={days} />
      </div>
    </main>
  );
}
