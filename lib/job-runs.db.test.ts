import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recordJobRun } from "@/lib/job-runs";
import { prisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("recordJobRun", () => {
  it("records a run that worked, with what it counted", async () => {
    const summary = await recordJobRun("covers", async () => ({ checked: 3, updated: 1 }));

    expect(summary).toEqual({ checked: 3, updated: 1 });
    const [run] = await prisma.jobRun.findMany();
    expect(run).toMatchObject({ job: "covers", succeeded: true, summary: { checked: 3, updated: 1 }, error: null });
    expect(run?.finishedAt).toBeInstanceOf(Date);
  });

  it("records a failure without addresses, and still fails", async () => {
    const failure = new Error("Can't reach postgres://user:password@host today");

    await expect(recordJobRun("imdb", () => Promise.reject(failure))).rejects.toBe(failure);

    const [run] = await prisma.jobRun.findMany();
    expect(run).toMatchObject({ succeeded: false, error: "Error: Can't reach [address] today" });
    expect(run?.finishedAt).toBeInstanceOf(Date);
  });

  it("shows a run as unfinished until it ends", async () => {
    const duringRun = await recordJobRun("details", async () => ({ runs: await prisma.jobRun.findMany() }));

    expect(duringRun.runs).toMatchObject([{ job: "details", finishedAt: null, succeeded: null }]);
  });

  it("deletes runs older than 90 days", async () => {
    const startedDaysAgo = (days: number) => ({ job: "imdb", startedAt: new Date(Date.now() - days * DAY_MS) });
    await prisma.jobRun.createMany({ data: [startedDaysAgo(91), startedDaysAgo(89)] });

    await recordJobRun("imdb", async () => ({}));

    expect(await prisma.jobRun.count()).toBe(2);
  });

  it("still runs the update when the start can't be recorded", async () => {
    vi.spyOn(prisma.jobRun, "create").mockRejectedValue(new Error("down"));

    expect(await recordJobRun("imdb", async () => ({ rated: 5 }))).toEqual({ rated: 5 });
  });

  it("still returns the result when the end can't be recorded", async () => {
    const update = async () => {
      await prisma.jobRun.deleteMany();
      return { rated: 5 };
    };

    expect(await recordJobRun("imdb", update)).toEqual({ rated: 5 });
  });
});
