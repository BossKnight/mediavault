const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const API_URL = "https://api.igdb.com/v4";
const REQUEST_TIMEOUT_MS = 5000;
const RETRY_DELAY_MS = 1000;
const MAX_TRIES = 3;
const RENEW_EARLY_MS = 60 * 60 * 1000;

class IgdbError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "IgdbError";
  }
}

/** IGDB is optional: without its keys, games keep RAWG's art. */
export function isIgdbConfigured(): boolean {
  return Boolean(process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET);
}

let savedToken: { value: string; expiresAt: number } | null = null;

/** Twitch limits how many tokens an app can have, so one is kept until shortly before it expires. */
async function getToken(): Promise<string> {
  if (savedToken && savedToken.expiresAt > Date.now()) return savedToken.value;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env.IGDB_CLIENT_ID ?? "",
      client_secret: process.env.IGDB_CLIENT_SECRET ?? "",
      grant_type: "client_credentials",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new IgdbError(`Twitch refused the IGDB keys with status ${response.status}`, response.status);

  const { access_token, expires_in } = (await response.json()) as { access_token: string; expires_in: number };
  savedToken = { value: access_token, expiresAt: Date.now() + expires_in * 1000 - RENEW_EARLY_MS };
  return access_token;
}

async function send(endpoint: string, query: string): Promise<Response> {
  return fetch(`${API_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Client-ID": process.env.IGDB_CLIENT_ID ?? "",
      Authorization: `Bearer ${await getToken()}`,
    },
    body: query,
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

/** Sends one query to IGDB. */
export async function askIgdb<Row>(endpoint: string, query: string): Promise<Row[]> {
  let response = await send(endpoint, query);
  for (let tries = 1; response.status === 429 && tries < MAX_TRIES; tries += 1) {
    // It allows 4 requests a second, which adding or importing several games at once can pass.
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * tries));
    response = await send(endpoint, query);
  }
  if (response.status === 401) savedToken = null;
  if (!response.ok) throw new IgdbError(`IGDB search failed with status ${response.status}`, response.status);
  return (await response.json()) as Row[];
}

/** IGDB's queries put a title in quotes. */
export const quotable = (title: string) => title.replace(/["\\]/g, " ").trim();
