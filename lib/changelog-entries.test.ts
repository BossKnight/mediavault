import { describe, expect, it } from "vitest";
import { CHANGE_GROUPS, CHANGELOG_SECTIONS } from "@/lib/changelog";
import { CHANGELOG_ENTRIES } from "@/lib/changelog-entries";

describe("CHANGELOG_ENTRIES", () => {
  it("finds the entry files", () => {
    expect(CHANGELOG_ENTRIES.at(-1)?.date).toBe("2026-08-25");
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
