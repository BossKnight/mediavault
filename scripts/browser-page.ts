import { type ChildProcessByStdio, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Readable } from "node:stream";

// Talks to Chrome directly, so the project needs no browser testing package.

const START_TIMEOUT_MS = 20_000;
const COMMAND_TIMEOUT_MS = 30_000;

type EventHandler = (params: never) => void;

export interface BrowserPage {
  send: (method: string, params?: object) => Promise<unknown>;
  on: <Params>(method: string, handler: (params: Params) => void) => void;
}

async function connect(debuggerUrl: string): Promise<BrowserPage & { disconnect: () => void }> {
  const socket = new WebSocket(debuggerUrl);
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve();
    socket.onerror = () => reject(new Error("Could not connect to Chrome"));
  });

  let lastId = 0;
  const pending = new Map<number, PromiseWithResolvers<unknown>>();
  const handlers = new Map<string, EventHandler>();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(String(data));
    if (message.id === undefined) {
      handlers.get(message.method)?.(message.params as never);
      return;
    }
    const command = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) command?.reject(new Error(`Chrome: ${message.error.message}`));
    else command?.resolve(message.result);
  };

  return {
    send(method, params = {}) {
      const id = ++lastId;
      const command = Promise.withResolvers<unknown>();
      pending.set(id, command);
      const timer = setTimeout(() => command.reject(new Error(`Chrome did not answer ${method}`)), COMMAND_TIMEOUT_MS);
      socket.send(JSON.stringify({ id, method, params }));
      return command.promise.finally(() => clearTimeout(timer));
    },
    on: (method, handler) => void handlers.set(method, handler as EventHandler),
    disconnect: () => socket.close(),
  };
}

async function readDebuggerPort(chrome: ChildProcessByStdio<null, null, Readable>): Promise<string> {
  let output = "";
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const timer = setTimeout(() => reject(new Error("Chrome took too long to start")), START_TIMEOUT_MS);
  chrome.once("error", reject);
  chrome.once("exit", () => reject(new Error(`Chrome stopped before it was ready:\n${output}`)));
  chrome.stderr.on("data", (chunk) => {
    output += chunk;
    const port = /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(output)?.[1];
    if (port) resolve(port);
  });
  return promise.finally(() => clearTimeout(timer));
}

/** Runs `visit` with an empty tab in a new Chrome profile, so nothing is cached. */
export async function withBrowserPage<Result>(visit: (page: BrowserPage) => Promise<Result>): Promise<Result> {
  const profile = await mkdtemp(path.join(tmpdir(), "vault-size-"));
  const chrome = spawn(
    process.env.CHROME_PATH ?? "google-chrome",
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const closed = new Promise<void>((resolve) => chrome.once("close", () => resolve()));

  try {
    const port = await readDebuggerPort(chrome);
    const response = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
    const { webSocketDebuggerUrl } = (await response.json()) as { webSocketDebuggerUrl: string };
    const page = await connect(webSocketDebuggerUrl);
    return await visit(page).finally(page.disconnect);
  } finally {
    chrome.kill();
    // Chrome writes to its profile until it has closed.
    await closed;
    await rm(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}
