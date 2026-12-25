import { Badge } from "@/components/ui/badge";
import { CHANGE_GROUPS, type ChangelogEntry, formatChangelogDate } from "@/lib/changelog";
import { MEDIA_TYPE_SECTION_LABELS } from "@/types/media";

/** One update: its title and date, what changed, and tags. */
export function ChangelogCard({ entry }: { entry: ChangelogEntry }) {
  const groups = CHANGE_GROUPS.filter(({ key }) => entry[key]?.length);
  const titleId = `${entry.id}-title`;

  return (
    <article
      id={entry.id}
      aria-labelledby={titleId}
      className="scroll-mt-6 rounded-card border border-border bg-surface p-6 target:border-accent sm:p-8"
    >
      <h2 id={titleId} className="text-xl font-semibold text-accent">
        {entry.title}
      </h2>
      <time dateTime={entry.date} className="mt-1 block text-sm font-medium text-surface-foreground">
        {formatChangelogDate(entry.date)}
      </time>

      <div className="mt-5 space-y-5 border-y border-border/40 py-5">
        {groups.map(({ key, heading }) => (
          <section key={key}>
            <h3 className="font-semibold text-surface-foreground">{heading}</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-surface-foreground">
              {entry[key]?.map((change) => <li key={change}>{change}</li>)}
            </ul>
          </section>
        ))}
      </div>

      <ul aria-label="Tags" className="mt-5 flex flex-wrap gap-2">
        {groups.map(({ key, tag, tone }) => (
          <li key={key}>
            <Badge tone={tone}>{tag}</Badge>
          </li>
        ))}
        {entry.sections?.map((section) => (
          <li key={section}>
            <Badge>{MEDIA_TYPE_SECTION_LABELS[section]}</Badge>
          </li>
        ))}
      </ul>
    </article>
  );
}
