/**
 * Runs `work` on every item, at most `limit` at a time. If one throws, no
 * more are started, and the error is thrown once those running have finished.
 */
export async function runPool<Item>(items: Item[], limit: number, work: (item: Item) => Promise<void>): Promise<void> {
  const queue = [...items];
  let failure: { error: unknown } | null = null;

  async function runNext(): Promise<void> {
    const item = queue.shift();
    if (item === undefined || failure) return;
    try {
      await work(item);
    } catch (error) {
      failure ??= { error };
    }
    await runNext();
  }

  await Promise.all(Array.from({ length: limit }, runNext));
  const stopped = failure as { error: unknown } | null;
  if (stopped) throw stopped.error;
}
