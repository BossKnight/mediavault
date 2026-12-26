import { expect, it } from "vitest";
import { formatDuration } from "@/lib/format-duration";

it.each([
  [116, "1 hr 56 min"],
  [45, "45 min"],
  [120, "2 hr"],
])("writes %i minutes as %s", (minutes, expected) => {
  expect(formatDuration(minutes)).toBe(expected);
});
