import type { ReactNode } from "react";

/** Titles that need a decision, always shown. */
export function ReviewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold text-foreground">{title}</h2>
      <ul className="divide-y divide-border">{children}</ul>
    </section>
  );
}

/** Titles that don't need one, folded away with their count. */
export function CollapsedSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <details>
      <summary className="focus-ring cursor-pointer rounded text-lg font-semibold text-foreground hover:text-accent">
        {title} <span className="text-sm font-normal text-muted-foreground">{count}</span>
      </summary>
      <ul className="mt-2 divide-y divide-border">{children}</ul>
    </details>
  );
}
