import { type ChangelogDay, formatChangelogDate } from "@/lib/changelog";

/** Links to each day on the page. Hidden on narrow screens, where it would push the updates down. */
export function RecentChanges({ days }: { days: ChangelogDay[] }) {
  return (
    <nav aria-labelledby="recent-changes" className="hidden lg:block">
      <h2 id="recent-changes" className="text-lg font-semibold text-foreground">
        Recent changes
      </h2>
      <ul className="mt-2 divide-y divide-border/40">
        {days.map((day) => (
          <li key={day.date} className="py-3">
            <a
              href={`#${day.date}`}
              className="focus-ring block rounded text-sm font-medium text-foreground transition-colors hover:text-accent"
            >
              {day.title}
              <time dateTime={day.date} className="mt-0.5 block font-normal text-muted-foreground">
                {formatChangelogDate(day.date)}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
