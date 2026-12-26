import { describe, expect, it } from "vitest";
import { CHANGE_GROUPS, CHANGELOG_SECTIONS } from "@/lib/changelog";
import { CHANGELOG_ENTRIES } from "@/lib/changelog-entries";

describe("CHANGELOG_ENTRIES", () => {
  it("lists days newest first, with one entry for each", () => {
    const dates = CHANGELOG_ENTRIES.map((day) => day.date);

    expect(dates).toEqual([...new Set(dates)].toSorted().reverse());
  });

  it.each(CHANGELOG_ENTRIES)("$date is a real date, has changes in every section it lists and no em dashes", (day) => {
    const listedSections = CHANGELOG_SECTIONS.filter((section) => day.sections[section]);
    const changesBySection = listedSections.map((section) =>
      CHANGE_GROUPS.flatMap(({ key }) => day.sections[section]?.[key] ?? []),
    );

    expect(new Date(day.date).toISOString().slice(0, 10)).toBe(day.date);
    expect(listedSections.length).toBeGreaterThan(0);
    for (const changes of changesBySection) expect(changes.length).toBeGreaterThan(0);
    expect([day.title, ...changesBySection.flat()].join(" ")).not.toContain("\u2014");
  });
});
