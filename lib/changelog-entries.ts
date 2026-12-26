import { type ChangelogChange, combineChanges } from "@/lib/changelog";

/**
 * Every update people can notice, one entry per day, newest first. Each pull
 * request adds a file of its own, changelog-entries/<day it goes live>/<what
 * changed>.ts, so that two open at once don't edit the same one.
 */
export const CHANGELOG_ENTRIES = combineChanges(
  import.meta.glob<ChangelogChange>("./changelog-entries/*/*.ts", { eager: true, import: "change" }),
);
