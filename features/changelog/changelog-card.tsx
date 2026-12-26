import { Badge } from "@/components/ui/badge";
import {
  CHANGE_GROUPS,
  CHANGELOG_SECTION_LABELS,
  CHANGELOG_SECTIONS,
  type ChangelogDay,
  formatChangelogDate,
  type SectionChanges,
} from "@/lib/changelog";

/** One day of updates: its title and date, then what is new and what was fixed in each section. */
export function ChangelogCard({ day }: { day: ChangelogDay }) {
  const titleId = `${day.date}-title`;

  return (
    <article
      id={day.date}
      aria-labelledby={titleId}
      className="scroll-mt-6 rounded-card border border-border bg-surface p-6 target:border-accent sm:p-8"
    >
      <h2 id={titleId} className="text-xl font-semibold text-accent">
        {day.title}
      </h2>
      <time dateTime={day.date} className="mt-1 block text-sm font-medium text-surface-foreground">
        {formatChangelogDate(day.date)}
      </time>

      <div className="mt-5 divide-y divide-border/40 border-t border-border/40">
        {CHANGELOG_SECTIONS.map((section) => {
          const changes = day.sections[section];
          return changes && <ChangelogSectionChanges key={section} label={CHANGELOG_SECTION_LABELS[section]} changes={changes} />;
        })}
      </div>
    </article>
  );
}

function ChangelogSectionChanges({ label, changes }: { label: string; changes: SectionChanges }) {
  return (
    <section aria-label={label} className="grid gap-3 py-5 last:pb-0 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6">
      <h3 className="font-semibold text-surface-foreground">{label}</h3>
      <div className="space-y-5">
        {CHANGE_GROUPS.filter(({ key }) => changes[key]?.length).map(({ key, label: groupLabel, tone }) => (
          <div key={key}>
            <h4>
              <Badge tone={tone}>{groupLabel}</Badge>
            </h4>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-surface-foreground">
              {changes[key]?.map((change) => <li key={change}>{change}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
