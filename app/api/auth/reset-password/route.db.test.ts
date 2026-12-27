import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/auth/reset-password/route";
import { DEVICE_COOKIE, readDeviceId } from "@/lib/known-device";
import { createResetToken } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";

const user = { id: "user-1", passwordHash: "old-hash" };
const newPassword = "correct-horse";

function resetRequest(token: string, password = newPassword) {
  return new Request("http://localhost/api/auth/reset-password", {
    method: "POST",
    headers: { "X-Forwarded-For": "203.0.113.7" },
    body: JSON.stringify({ token, password }),
  });
}

async function currentHash() {
  const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  return passwordHash;
}

beforeEach(async () => {
  vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
  await prisma.user.create({ data: { ...user, email: "collector@example.com" } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("POST /api/auth/reset-password", () => {
  it("sets the new password", async () => {
    const response = await POST(resetRequest(createResetToken(user)));

    expect(response.status).toBe(200);
    expect(await bcrypt.compare(newPassword, await currentHash())).toBe(true);
  });

  it("marks the browser as the account's, but not when the link is refused", async () => {
    const token = createResetToken(user);

    const changed = await POST(resetRequest(token));
    const refused = await POST(resetRequest(token));

    expect(readDeviceId(changed.cookies.get(DEVICE_COOKIE)?.value, "collector@example.com")).not.toBeNull();
    expect(refused.cookies.get(DEVICE_COOKIE)).toBeUndefined();
  });

  it("refuses a link that was already used", async () => {
    const token = createResetToken(user);
    await POST(resetRequest(token));

    const response = await POST(resetRequest(token, "another-password"));

    expect(response.status).toBe(410);
    expect(await bcrypt.compare(newPassword, await currentHash())).toBe(true);
  });

  it("lets only one of two simultaneous uses succeed", async () => {
    const token = createResetToken(user);

    const responses = await Promise.all([POST(resetRequest(token)), POST(resetRequest(token, "another-password"))]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 410]);
  });

  it("refuses a link after 30 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-01T12:00:00Z") });
    const token = createResetToken(user);
    vi.setSystemTime(new Date("2026-01-01T12:30:00Z"));

    const response = await POST(resetRequest(token));

    expect(response.status).toBe(410);
    expect(await currentHash()).toBe(user.passwordHash);
  });

  it("refuses tampered, malformed and unknown-account links", async () => {
    const token = createResetToken(user);
    const [, signature] = token.split(".");
    const laterExpiry = Buffer.from(JSON.stringify({ userId: user.id, expiresAt: Date.now() * 2 })).toString("base64url");
    const badTokens = [`${laterExpiry}.${signature}`, `${token}x`, "nonsense", "a.b", createResetToken({ ...user, id: "nobody" })];

    for (const badToken of badTokens) {
      const response = await POST(resetRequest(badToken));
      expect(response.status).toBe(410);
    }
    expect(await currentHash()).toBe(user.passwordHash);
  });

  it("rejects a short password without using up the link", async () => {
    const token = createResetToken(user);

    const rejected = await POST(resetRequest(token, "short"));
    const accepted = await POST(resetRequest(token));

    expect(rejected.status).toBe(400);
    expect(accepted.status).toBe(200);
  });

  it("returns 429 after ten attempts from one IP", async () => {
    for (let attempt = 0; attempt < 10; attempt++) await POST(resetRequest("nonsense"));

    const response = await POST(resetRequest(createResetToken(user)));

    expect(response.status).toBe(429);
    expect(await currentHash()).toBe(user.passwordHash);
  });
});
