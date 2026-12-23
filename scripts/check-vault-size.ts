// Fails when a first visit to the vault downloads too much JavaScript. It
// counts what a browser downloads, because the build output can list a file as
// split out when the page still loads it straight away.
//   npm run check:size   (needs the built app running, see README)
import { setTimeout as delay } from "node:timers/promises";
import { type BrowserPage, withBrowserPage } from "./browser-page";
import { type DownloadedScript, reportVaultSize } from "./vault-size-report";

const BASE_URL = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
const EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@mediavault.app";
const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "password123";

const QUIET_MS = 1_500;
const LOAD_TIMEOUT_MS = 45_000;

const readCookies = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => {
    const pair = cookie.split(";", 1)[0] ?? "";
    const separator = pair.indexOf("=");
    return { name: pair.slice(0, separator), value: pair.slice(separator + 1) };
  });

async function signIn() {
  const csrfResponse = await fetch(`${BASE_URL}/api/auth/csrf`);
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
  const response = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: { cookie: readCookies(csrfResponse).map(({ name, value }) => `${name}=${value}`).join("; ") },
    body: new URLSearchParams({ csrfToken, email: EMAIL, password: PASSWORD }),
  });
  const cookies = readCookies(response);
  if (!cookies.some(({ name }) => name.endsWith("session-token"))) {
    throw new Error(`Could not sign in as ${EMAIL}. Run "npm run prisma:seed" to create the demo account.`);
  }
  return cookies;
}

function recordDownloads(page: BrowserPage) {
  const scriptUrls = new Map<string, string>();
  const active = new Set<string>();
  const downloads = {
    active,
    scripts: [] as DownloadedScript[],
    failures: [] as string[],
    documentUrl: "",
    loaded: false,
    lastActivity: Date.now(),
  };

  page.on<{ requestId: string }>("Network.requestWillBeSent", ({ requestId }) => {
    active.add(requestId);
    downloads.lastActivity = Date.now();
  });
  page.on<{ requestId: string; type: string; response: { url: string; status: number } }>(
    "Network.responseReceived",
    ({ requestId, type, response }) => {
      if (type !== "Document" && type !== "Script") return;
      if (type === "Document") downloads.documentUrl = response.url;
      if (type === "Script") scriptUrls.set(requestId, response.url);
      if (response.status >= 400) downloads.failures.push(`${response.status} ${response.url}`);
    },
  );
  page.on<{ requestId: string; encodedDataLength: number }>("Network.loadingFinished", (event) => {
    const url = scriptUrls.get(event.requestId);
    if (url) downloads.scripts.push({ url: url.replace(BASE_URL, ""), bytes: event.encodedDataLength });
    active.delete(event.requestId);
    downloads.lastActivity = Date.now();
  });
  page.on<{ requestId: string; type: string; errorText: string }>("Network.loadingFailed", (event) => {
    if (event.type === "Script") downloads.failures.push(`${event.errorText} ${scriptUrls.get(event.requestId) ?? ""}`);
    active.delete(event.requestId);
    downloads.lastActivity = Date.now();
  });
  page.on("Page.loadEventFired", () => {
    downloads.loaded = true;
    downloads.lastActivity = Date.now();
  });
  return downloads;
}

async function visitPage(page: BrowserPage, url: string): Promise<DownloadedScript[]> {
  const downloads = recordDownloads(page);
  await page.send("Page.navigate", { url });

  const deadline = Date.now() + LOAD_TIMEOUT_MS;
  while (!downloads.loaded || downloads.active.size > 0 || Date.now() - downloads.lastActivity < QUIET_MS) {
    if (Date.now() > deadline) throw new Error(`${url} did not finish loading`);
    await delay(100);
  }

  // A redirect to the login page would pass the check without measuring the vault.
  if (downloads.documentUrl !== url) {
    throw new Error(`Expected ${url} but the browser loaded ${downloads.documentUrl || "nothing"}`);
  }
  if (downloads.failures.length > 0) {
    throw new Error(`The vault did not load fully:\n${downloads.failures.join("\n")}`);
  }
  return downloads.scripts;
}

async function main() {
  const cookies = await signIn();
  const scripts = await withBrowserPage(async (page) => {
    await page.send("Network.enable");
    await page.send("Page.enable");
    await page.send("Network.setCookies", { cookies: cookies.map((cookie) => ({ ...cookie, url: BASE_URL })) });
    return visitPage(page, `${BASE_URL}/vault`);
  });

  const { passed, message } = reportVaultSize(scripts);
  if (passed) {
    console.log(message);
    return;
  }
  console.error(process.env.GITHUB_ACTIONS ? `::error title=Vault page size::${message.replaceAll("\n", "%0A")}` : message);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
