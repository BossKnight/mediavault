import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { mediaItem: { findMany } } }));

import { GET } from "@/app/api/cron/imdb/route";

const run = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/imdb", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "secret");
  findMany.mockReset().mockResolvedValue([]);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/imdb", () => {
  it("runs the update for the scheduler", async () => {
    const response = await run("Bearer secret");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ linked: 0, rated: 0, credited: null });
  });

  it.each([undefined, "Bearer wrong", "secret"])("refuses %s", async (authorization) => {
    const response = await run(authorization);

    expect(response.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("refuses everyone when no secret is set", async () => {
    vi.stubEnv("CRON_SECRET", "");

    expect((await run("Bearer ")).status).toBe(401);
    expect((await run("Bearer undefined")).status).toBe(401);
  });

  it("reports a failure without leaking its details", async () => {
    findMany.mockRejectedValue(new Error("postgres://user:password@host"));

    const response = await run("Bearer secret");

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("password");
  });
});
