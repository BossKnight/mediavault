import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, jobRun } = vi.hoisted(() => ({
  findMany: vi.fn(),
  jobRun: { deleteMany: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { mediaItem: { findMany }, jobRun } }));

import { GET } from "@/app/api/cron/covers/route";

const run = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/covers", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "secret");
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
  findMany.mockReset().mockResolvedValue([]);
  jobRun.create.mockReset().mockResolvedValue({ id: "run" });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/covers", () => {
  it("runs the update for the scheduler", async () => {
    const response = await run("Bearer secret");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ checked: 0, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0, failed: 0 });
  });

  it("records the run", async () => {
    await run("Bearer secret");

    expect(jobRun.create).toHaveBeenCalledWith(expect.objectContaining({ data: { job: "covers" } }));
  });

  it.each([undefined, "Bearer wrong", "secret"])("refuses %s", async (authorization) => {
    const response = await run(authorization);

    expect(response.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
    expect(jobRun.create).not.toHaveBeenCalled();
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
