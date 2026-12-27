import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("manifest", () => {
  it("only names icons that exist", () => {
    const { icons = [], shortcuts = [] } = manifest();
    const files = [...icons, ...shortcuts.flatMap((shortcut) => shortcut.icons ?? [])].map(({ src }) => src);

    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((src) => !existsSync(join(process.cwd(), "public", src)))).toEqual([]);
  });
});
