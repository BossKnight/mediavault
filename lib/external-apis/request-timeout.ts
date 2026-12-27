// Long enough for a slow answer that works. Without a limit, a provider that hangs would
// keep someone's search waiting for minutes, or use up a daily job's whole run.
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Cancels a request to a provider that takes too long, including while its answer is
 * still downloading. The clock starts here, so every request needs a signal of its own.
 */
export const requestTimeout = (): AbortSignal => AbortSignal.timeout(REQUEST_TIMEOUT_MS);
