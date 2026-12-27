import { requestTimeout } from "./request-timeout";

const UPCITEMDB_TRIAL_URL = "https://api.upcitemdb.com/prod/trial/lookup";

class UpcLookupError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "UpcLookupError";
  }
}

/** UPCitemdb refused the lookup because the server used up its allowance. */
export class UpcLimitError extends Error {
  constructor(public period: "minute" | "day") {
    super(`UPCitemdb's limit per ${period} is used up`);
    this.name = "UpcLimitError";
  }
}

/**
 * Which limit a refusal is about. The rate limit headers describe whichever one was
 * reached, so none being left doesn't mean the day's are gone. Only the body's code
 * says, and the headers are the best guess without it.
 */
async function readLimitPeriod(response: Response): Promise<UpcLimitError["period"]> {
  const body = (await response.json().catch(() => null)) as { code?: string } | null;
  if (body?.code === "TOO_FAST") return "minute";
  if (body?.code === "EXCEED_LIMIT") return "day";
  return response.headers.get("X-RateLimit-Remaining") === "0" ? "day" : "minute";
}

/**
 * Looks up a UPC/EAN barcode against UPCitemdb's free trial endpoint and
 * returns the matched product's name. A movie, TV boxset, or game's UPC
 * doesn't encode a title directly, so this name is what gets fed into the
 * existing title search to find the actual catalog match. Returns null
 * when nothing matches.
 *
 * The trial tier needs no API key (it's rate-limited by IP to 6 lookups a
 * minute and 100 a day). Swap in a paid key and /prod/v1/lookup if that limit becomes a
 * real problem.
 */
export async function lookupUpc(code: string): Promise<string | null> {
  const url = new URL(UPCITEMDB_TRIAL_URL);
  url.searchParams.set("upc", code);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: requestTimeout(),
    cache: "no-store",
  });

  // It answers 404 for a barcode it doesn't have, and 400 for one it can't read.
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) {
    if (response.status === 429) throw new UpcLimitError(await readLimitPeriod(response));
    throw new UpcLookupError(`UPC lookup failed with status ${response.status}`, response.status);
  }

  const data = (await response.json()) as { items?: { title?: string }[] };
  return data.items?.[0]?.title?.trim() || null;
}
