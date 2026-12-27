import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDeviceCookie } from "@/lib/known-device";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { isSignInAllowed } from "@/lib/sign-in-limits";

const EMAIL = "collector@example.com";
let strangers = 0;

/** An attempt from a browser and IP not seen before. */
function strangerTries(email = EMAIL) {
  strangers += 1;
  return isSignInAllowed({ email, clientIp: `stranger-${strangers}`, deviceCookie: undefined });
}

async function useUpSharedLimit(email = EMAIL) {
  for (let attempt = 0; attempt < RATE_LIMITS.loginAccount.limit; attempt += 1) await strangerTries(email);
}

beforeEach(() => vi.stubEnv("NEXTAUTH_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("isSignInAllowed", () => {
  it("limits new browsers together, whatever their IPs", async () => {
    const results = [];
    for (let attempt = 0; attempt <= RATE_LIMITS.loginAccount.limit; attempt += 1) results.push(await strangerTries());

    expect(results.filter(Boolean)).toHaveLength(RATE_LIMITS.loginAccount.limit);
    expect(results.at(-1)).toBe(false);
  });

  it("still lets a known browser in once the shared limit is used up", async () => {
    const { value: deviceCookie } = createDeviceCookie(EMAIL);
    await useUpSharedLimit();

    expect(await isSignInAllowed({ email: EMAIL, clientIp: "stranger-1", deviceCookie })).toBe(true);
  });

  it("limits a known browser too", async () => {
    const { value: deviceCookie } = createDeviceCookie(EMAIL);
    const attempt = { email: EMAIL, clientIp: "home", deviceCookie };
    for (let tries = 0; tries < RATE_LIMITS.login.limit; tries += 1) await isSignInAllowed(attempt);

    expect(await isSignInAllowed(attempt)).toBe(false);
  });

  it("treats another account's browser as new", async () => {
    const { value: deviceCookie } = createDeviceCookie("other@example.com");
    await useUpSharedLimit();

    expect(await isSignInAllowed({ email: EMAIL, clientIp: "elsewhere", deviceCookie })).toBe(false);
  });

  it("keeps accounts apart", async () => {
    await useUpSharedLimit();

    expect(await strangerTries("other@example.com")).toBe(true);
  });

  it("stops counting an IP against the account once that IP is over its own limit", async () => {
    const attempt = { email: EMAIL, clientIp: "one-ip", deviceCookie: undefined };
    for (let tries = 0; tries < RATE_LIMITS.loginAccount.limit * 2; tries += 1) await isSignInAllowed(attempt);

    expect(await isSignInAllowed(attempt)).toBe(false);
    expect(await strangerTries()).toBe(true);
  });

  it("doesn't store the email", async () => {
    await strangerTries();

    const rows = await prisma.rateLimit.findMany();
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain("collector");
  });
});
