import { expect, it } from "vitest";
import { runPool } from "./run-pool";

it("runs everything, no more than the limit at once", async () => {
  let running = 0;
  let mostAtOnce = 0;
  const finished: number[] = [];

  await runPool([1, 2, 3, 4, 5], 2, async (item) => {
    running += 1;
    mostAtOnce = Math.max(mostAtOnce, running);
    await Promise.resolve();
    running -= 1;
    finished.push(item);
  });

  expect(mostAtOnce).toBe(2);
  expect(finished).toEqual([1, 2, 3, 4, 5]);
});

it("starts nothing more after a failure, and reports it", async () => {
  const started: number[] = [];

  const pool = runPool([1, 2, 3, 4], 2, async (item) => {
    started.push(item);
    if (item === 1) throw new Error("stop");
  });

  await expect(pool).rejects.toThrow("stop");
  expect(started).not.toContain(4);
});
