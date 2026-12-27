type Ask<Answer> = () => Promise<Answer>;

/**
 * Asks again when the first try is slow, and uses whichever succeeds first. For
 * providers that sometimes leave a request hanging but answer the next one.
 */
export async function withSecondTry<Answer>(
  firstTry: Ask<Answer>,
  secondTry: Ask<Answer>,
  waitMs: number,
): Promise<Answer> {
  const first = firstTry();

  // An early failure is thrown from here: the provider did answer, so asking again only adds load.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<"slow">((resolve) => {
    timer = setTimeout(() => resolve("slow"), waitMs);
  });
  const outcome = await Promise.race([first.then(() => "answered" as const), slow]).finally(() => clearTimeout(timer));
  if (outcome === "answered") return first;

  // The first try keeps running, because its answer may be about to arrive.
  try {
    return await Promise.any([first, secondTry()]);
  } catch {
    // Both failed. The first try's own error says more than the combined one.
    return first;
  }
}
