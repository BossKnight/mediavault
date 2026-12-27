import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type JobName = "imdb" | "covers" | "details" | "boxes" | "people" | "episodes";

const KEEP_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ERROR_LENGTH = 300;

/** Runs a daily update and records when it ran and whether it worked. Fails only if the update does. */
export async function recordJobRun<Summary extends object>(job: JobName, update: () => Promise<Summary>): Promise<Summary> {
  const runId = await startRun(job);
  try {
    const summary = await update();
    await finishRun(runId, { succeeded: true, summary: { ...summary } });
    return summary;
  } catch (error) {
    await finishRun(runId, { succeeded: false, error: describeError(error) });
    throw error;
  }
}

async function startRun(job: JobName): Promise<string | null> {
  try {
    const { id } = await prisma.jobRun.create({ data: { job }, select: { id: true } });
    await prisma.jobRun.deleteMany({ where: { startedAt: { lt: new Date(Date.now() - KEEP_DAYS * DAY_MS) } } });
    return id;
  } catch (error) {
    console.error(`Couldn't record the start of the ${job} update`, error);
    return null;
  }
}

async function finishRun(id: string | null, outcome: Prisma.JobRunUpdateInput): Promise<void> {
  if (!id) return;
  try {
    await prisma.jobRun.update({ where: { id }, data: { ...outcome, finishedAt: new Date() }, select: { id: true } });
  } catch (error) {
    console.error("Couldn't record how a daily update ended", error);
  }
}

/** Leaves out addresses, which can hold a password or an API key. */
function describeError(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text.replace(/\w+:\/\/\S+/g, "[address]").slice(0, MAX_ERROR_LENGTH);
}
