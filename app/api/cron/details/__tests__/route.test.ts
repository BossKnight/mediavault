import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, findEntries, jobRun } = vi.hoisted(() => ({
  findMany: vi.fn(),
  findEntries: vi.fn(),
  jobRun: { deleteMany: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { mediaItem: { findMany }, userMediaProgress: { findMany: findEntries }, jobRun } }));

import { GET } from "@/app/api/cron/details/route";

const run = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/details", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "secret");
  findMany.mockReset().mockResolvedValue([]);
  findEntries.mockReset().mockResolvedValue([]);
  jobRun.create.mockReset().mockResolvedValue({ id: "run" });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/details", () => {
  it("runs the update for the scheduler", async () => {
    const response = await run("Bearer secret");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ checked: 0, updated: 0, people: 0, printings: { checked: 0, updated: 0 } });
  });

  it("records the run", async () => {
    await run("Bearer secret");

    expect(jobRun.create).toHaveBeenCalledWith(expect.objectContaining({ data: { job: "details" } }));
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
