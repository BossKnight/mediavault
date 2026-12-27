import { describe, expect, it } from "vitest";
import { reportFunctionSize } from "./function-size-report";

describe("reportFunctionSize", () => {
  it("passes at exactly the limit and names the largest route", () => {
    const routes = [
      { route: "/login", files: [{ path: "a.js", bytes: 1_000_000 }] },
      { route: "/vault", files: [{ path: "a.js", bytes: 4_000_000 }, { path: "b.js", bytes: 6_000_000 }] },
    ];

    const report = reportFunctionSize(routes, 10);

    expect(report).toEqual({
      passed: true,
      message: "The largest server function is /vault at 10.0 MB. The limit is 10 MB.",
    });
  });

  it("fails over the limit with the largest files first and how to fix it", () => {
    const files = [{ path: "small.js", bytes: 1_000_000 }, { path: "engine.wasm", bytes: 10_000_000 }];

    const report = reportFunctionSize([{ route: "/vault", files }], 10);

    expect(report.passed).toBe(false);
    expect(report.message).toMatch(/10\.0 MB {2}engine\.wasm\n.*1\.0 MB {2}small\.js/);
    expect(report.message).toContain("outputFileTracingExcludes");
  });

  it("fails when nothing was measured", () => {
    expect(reportFunctionSize([]).passed).toBe(false);
    expect(reportFunctionSize([{ route: "/vault", files: [] }]).passed).toBe(false);
  });
});
