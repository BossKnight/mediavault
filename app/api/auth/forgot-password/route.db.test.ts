import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { pendingWork } = vi.hoisted(() => ({ pendingWork: [] as (() => Promise<void>)[] }));
// after() only works inside a Next.js request, so its work is collected and run here.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (work: () => Promise<void>) => pendingWork.push(work),
}));

import { POST } from "@/app/api/auth/forgot-password/route";
import { findUserByResetToken } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import { readResetToken } from "@/lib/reset-link";

const sendEmail = vi.fn<typeof fetch>();

function forgotPasswordRequest(body: unknown) {
  return new Request("https://forged.example/api/auth/forgot-password", {
    method: "POST",
    headers: { "X-Forwarded-For": "203.0.113.7" },
    body: JSON.stringify(body),
  });
}

async function runPendingWork() {
  await Promise.all(pendingWork.splice(0).map((work) => work()));
}

beforeEach(async () => {
  pendingWork.length = 0;
  sendEmail.mockReset().mockImplementation(async () => Response.json({ id: "email-1" }));
  vi.stubGlobal("fetch", sendEmail);
  vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
  vi.stubEnv("NEXTAUTH_URL", "https://vault.example");
  vi.stubEnv("RESEND_API_KEY", "test-key");
  await prisma.user.create({ data: { id: "user-1", email: "collector@example.com", passwordHash: "old-hash" } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/auth/forgot-password", () => {
  it("emails the account a working link on the configured site, not the requested host", async () => {
    const response = await POST(forgotPasswordRequest({ email: " Collector@Example.com " }));
    await runPendingWork();

    expect(response.status).toBe(200);
    const email = JSON.parse(String(sendEmail.mock.calls[0]?.[1]?.body));
    expect(email.to).toBe("collector@example.com");
    const link = new URL(email.text.match(/https:\S+/)[0]);
    expect(link.origin + link.pathname).toBe("https://vault.example/reset-password");
    expect(await findUserByResetToken(readResetToken(link.hash) ?? "")).toMatchObject({ id: "user-1" });
  });

  it("uses Vercel's production address when NEXTAUTH_URL is unset", async () => {
    vi.stubEnv("NEXTAUTH_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "live.example");

    await POST(forgotPasswordRequest({ email: "collector@example.com" }));
    await runPendingWork();

    expect(String(sendEmail.mock.calls[0]?.[1]?.body)).toContain("https://live.example/reset-password#token=");
  });

  it("gives an unknown email the same reply, and sends nothing", async () => {
    const known = await POST(forgotPasswordRequest({ email: "collector@example.com" }));
    pendingWork.length = 0;

    const unknown = await POST(forgotPasswordRequest({ email: "stranger@example.com" }));
    await runPendingWork();

    expect(unknown.status).toBe(known.status);
    expect(await unknown.json()).toEqual(await known.json());
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("logs a refused email without the address instead of failing", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    sendEmail.mockResolvedValue(new Response("only collector@example.com is allowed", { status: 403 }));

    await POST(forgotPasswordRequest({ email: "collector@example.com" }));
    await runPendingWork();

    const logged = String(logError.mock.calls[0]?.[1]);
    expect(logged).toContain("403");
    expect(logged).not.toContain("collector@example.com");
  });

  it("rejects an invalid email", async () => {
    const response = await POST(forgotPasswordRequest({ email: "not-an-email" }));

    expect(response.status).toBe(400);
    expect(pendingWork).toHaveLength(0);
  });

  it("says resets are unavailable when no email key is set", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("RESEND_API_KEY", "");

    const response = await POST(forgotPasswordRequest({ email: "collector@example.com" }));

    expect(response.status).toBe(503);
  });

  it("returns 429 after five requests from one IP", async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await POST(forgotPasswordRequest({ email: "collector@example.com" }));
    }

    const response = await POST(forgotPasswordRequest({ email: "collector@example.com" }));

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});
