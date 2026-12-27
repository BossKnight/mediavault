// TMDB allows about 40 requests a second.
const BATCH_SIZE = 20;
const BATCH_INTERVAL_MS = 700;

/**
 * Asks TMDB about many things, 20 at a time, until `stopAt`. Returns the answers. Whatever
 * failed or wasn't reached is left for the next run.
 */
export async function askTmdbInBatches<Item, Answer>(
  items: Item[],
  ask: (item: Item) => Promise<Answer>,
  stopAt: number,
): Promise<Answer[]> {
  const answers: Answer[] = [];
  for (let start = 0; start < items.length && Date.now() < stopAt; start += BATCH_SIZE) {
    if (start > 0) await new Promise((resolve) => setTimeout(resolve, BATCH_INTERVAL_MS));
    const results = await Promise.allSettled(items.slice(start, start + BATCH_SIZE).map(ask));
    const answered = results.filter((result) => result.status === "fulfilled");
    answers.push(...answered.map(({ value }) => value));
    const failure = results.find((result) => result.status === "rejected");
    if (failure) console.warn("Some TMDB lookups failed", failure.reason);
    // A whole batch without an answer means that TMDB is down or not configured, so asking on would only waste the run.
    if (answered.length === 0) break;
  }
  return answers;
}
