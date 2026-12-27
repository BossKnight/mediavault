import { AppHeader } from "@/features/navigation/app-header";

export default function ItemLoading() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-4 sm:pt-10 sm:px-6 lg:px-8">
      <AppHeader />
      <p role="status" className="sr-only">
        Loading details...
      </p>
      <div aria-hidden className="mt-16 flex gap-4 motion-safe:animate-pulse sm:gap-6">
        <div className="aspect-[2/3] w-28 shrink-0 rounded-lg bg-surface-raised sm:w-36" />
        <div className="flex flex-1 flex-col gap-3">
          <div className="h-6 w-3/4 rounded bg-surface-raised" />
          <div className="h-4 w-1/2 rounded bg-surface-raised" />
        </div>
      </div>
    </main>
  );
}
