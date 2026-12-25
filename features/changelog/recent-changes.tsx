import { type ChangelogEntry, formatChangelogDate } from "@/lib/changelog";

/** Links to each update on the page. Hidden on narrow screens, where it would push the updates down. */
export function RecentChanges({ entries }: { entries: ChangelogEntry[] }) {
  return (
    <nav aria-labelledby="recent-changes" className="hidden lg:block">
      <h2 id="recent-changes" className="text-lg font-semibold text-foreground">
        Recent changes
      </h2>
      <ul className="mt-2 divide-y divide-border/40">
        {entries.map((entry) => (
          <li key={entry.id} className="py-3">
            <a
              href={`#${entry.id}`}
              className="focus-ring block rounded text-sm font-medium text-foreground transition-colors hover:text-accent"
            >
              {entry.title}
              <time dateTime={entry.date} className="mt-0.5 block font-normal text-muted-foreground">
                {formatChangelogDate(entry.date)}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
