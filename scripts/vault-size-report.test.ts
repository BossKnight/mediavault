import { describe, expect, it } from "vitest";
import { reportVaultSize } from "./vault-size-report";

describe("reportVaultSize", () => {
  it("passes at exactly the limit and states the size", () => {
    const report = reportVaultSize([{ url: "/a.js", bytes: 60_000 }, { url: "/b.js", bytes: 40_000 }], 100);

    expect(report).toEqual({
      passed: true,
      message: "A first visit to the vault downloads 100.0 KB of JavaScript. The limit is 100 KB.",
    });
  });

  it("fails over the limit with the size, the largest files first, and how to raise the limit", () => {
    const report = reportVaultSize([{ url: "/small.js", bytes: 1_000 }, { url: "/large.js", bytes: 104_000 }], 100);

    expect(report.passed).toBe(false);
    expect(report.message).toContain("105.0 KB of JavaScript. The limit is 100 KB. That is 5.0 KB over.");
    expect(report.message).toMatch(/104\.0 KB {2}\/large\.js\n.*1\.0 KB {2}\/small\.js/);
    expect(report.message).toContain("raise VAULT_JS_LIMIT_KB in scripts/vault-size-report.ts");
  });

  it("fails when nothing was measured", () => {
    expect(reportVaultSize([]).passed).toBe(false);
  });
});
