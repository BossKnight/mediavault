import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, jobRun } = vi.hoisted(() => ({
  findMany: vi.fn(),
  jobRun: { deleteMany: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { userMediaProgress: { findMany }, jobRun } }));

import { GET } from "@/app/api/cron/boxes/route";

const run = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/boxes", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "secret");
  findMany.mockReset().mockResolvedValue([]);
  jobRun.create.mockReset().mockResolvedValue({ id: "run" });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/boxes", () => {
  it("runs the update for the scheduler", async () => {
    const response = await run("Bearer secret");

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ catalogRead: false, wanted: 0 });
  });

  it("refuses anyone else", async () => {
    expect((await run()).status).toBe(401);
    expect((await run("Bearer wrong")).status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("reports a failure", async () => {
    findMany.mockRejectedValue(new Error("Database unavailable"));

    expect((await run("Bearer secret")).status).toBe(500);
  });
});
