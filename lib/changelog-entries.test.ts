import { describe, expect, it } from "vitest";
import { CHANGE_GROUPS, formatChangelogDate } from "@/lib/changelog";
import { CHANGELOG_ENTRIES } from "@/lib/changelog-entries";

describe("CHANGELOG_ENTRIES", () => {
  it("lists updates newest first", () => {
    const dates = CHANGELOG_ENTRIES.map((entry) => entry.date);

    expect(dates).toEqual(dates.toSorted().reverse());
  });

  it("gives every update its own address", () => {
    const ids = CHANGELOG_ENTRIES.map((entry) => entry.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it.each(CHANGELOG_ENTRIES)("$id has a real date, at least one change and no em dashes", (entry) => {
    const changes = CHANGE_GROUPS.flatMap(({ key }) => entry[key] ?? []);

    expect(new Date(entry.date).toISOString().slice(0, 10)).toBe(entry.date);
    expect(changes.length).toBeGreaterThan(0);
    expect([entry.title, ...changes].join(" ")).not.toContain("\u2014");
  });
});

describe("formatChangelogDate", () => {
  it("shows the day as written, whatever the time zone", () => {
    expect(formatChangelogDate("2026-12-25")).toBe("Dec 25, 2026");
    expect(formatChangelogDate("2026-01-01")).toBe("Jan 1, 2026");
  });
});
