import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession }));

import { passwordFingerprint } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

beforeEach(async () => {
  vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
  await prisma.user.create({ data: { id: "user-1", email: "collector@example.com", passwordHash: "old-hash" } });
  getServerSession.mockReset().mockResolvedValue({
    user: { id: "user-1", passwordFingerprint: passwordFingerprint("old-hash") },
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("getCurrentUserId", () => {
  it("returns the signed-in user", async () => {
    expect(await getCurrentUserId()).toBe("user-1");
  });

  it("returns null when no one is signed in", async () => {
    getServerSession.mockResolvedValue(null);

    expect(await getCurrentUserId()).toBeNull();
  });

  it("ends sessions from before a password change", async () => {
    await prisma.user.update({ where: { id: "user-1" }, data: { passwordHash: "new-hash" } });

    expect(await getCurrentUserId()).toBeNull();
  });

  it("ends sessions that carry no fingerprint", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1" } });

    expect(await getCurrentUserId()).toBeNull();
  });

  it("ends sessions for a deleted account", async () => {
    await prisma.user.delete({ where: { id: "user-1" } });

    expect(await getCurrentUserId()).toBeNull();
  });
});
