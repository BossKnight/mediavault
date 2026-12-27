import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, consumeRateLimit, compare, setCookie } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  consumeRateLimit: vi.fn(),
  compare: vi.fn(),
  setCookie: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: setCookie }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique } } }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit,
}));
vi.mock("bcryptjs", () => ({ default: { compare } }));

import type { CredentialsConfig } from "next-auth/providers/credentials";
import { authOptions } from "@/lib/auth";
import { PLACEHOLDER_HASH } from "@/lib/password";
import { TOO_MANY_LOGIN_ATTEMPTS } from "@/lib/auth-errors";

// CredentialsProvider keeps the user-supplied authorize on `options`.
const { authorize } = (authOptions.providers[0] as CredentialsConfig).options as CredentialsConfig;
const request = { headers: { "x-forwarded-for": "203.0.113.7" } };
const credentials = { email: "Reader@Example.com", password: "correct-horse" };

beforeEach(() => {
  vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
  findUnique.mockReset().mockResolvedValue({
    id: "user-1",
    email: "reader@example.com",
    name: "Reader",
    passwordHash: "hash",
  });
  compare.mockReset().mockResolvedValue(true);
  setCookie.mockReset();
  consumeRateLimit.mockReset().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
});

afterEach(() => vi.unstubAllEnvs());

describe("credentials authorize", () => {
  it("signs in with a correct password, counting the attempt against the client IP", async () => {
    const user = await authorize(credentials, request);

    expect(user).toEqual({
      id: "user-1",
      email: "reader@example.com",
      name: "Reader",
      passwordFingerprint: expect.any(String),
    });
    expect(user).not.toHaveProperty("passwordHash");
    expect(consumeRateLimit.mock.calls[0]![0]).toBe("login:203.0.113.7");
    expect(findUnique).toHaveBeenCalledWith({ where: { email: "reader@example.com" } });
  });

  it("rejects a wrong password, without marking the browser as known", async () => {
    compare.mockResolvedValue(false);

    expect(await authorize(credentials, request)).toBeNull();
    expect(setCookie).not.toHaveBeenCalled();
  });

  it("rejects an unknown email only after checking the password against a stand-in", async () => {
    findUnique.mockResolvedValue(null);

    expect(await authorize(credentials, request)).toBeNull();
    expect(compare).toHaveBeenCalledWith("correct-horse", PLACEHOLDER_HASH);
  });

  it("throws a dedicated error once the IP is over the limit, before checking the password", async () => {
    consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 300 });

    await expect(authorize(credentials, request)).rejects.toThrow(TOO_MANY_LOGIN_ATTEMPTS);
    expect(findUnique).not.toHaveBeenCalled();
    expect(compare).not.toHaveBeenCalled();
  });
});

describe("the session", () => {
  const { jwt, session } = authOptions.callbacks!;
  const user = { id: "user-1", email: "reader@example.com", passwordFingerprint: "fingerprint" };

  it("carries the user's id and password fingerprint from sign-in to every later request", async () => {
    const signedIn = await jwt!({ token: { email: user.email }, user } as Parameters<NonNullable<typeof jwt>>[0]);
    const later = await jwt!({ token: signedIn } as Parameters<NonNullable<typeof jwt>>[0]);

    const current = await session!({
      session: { user: { email: user.email }, expires: "" },
      token: later,
    } as Parameters<NonNullable<typeof session>>[0]);

    expect(current.user).toEqual({ email: user.email, id: "user-1", passwordFingerprint: "fingerprint" });
  });
});
