import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, deleteOldIpAddresses } from "@/lib/rate-limit";

const rule = { limit: 3, windowSeconds: 60 };

describe("consumeRateLimit", () => {
  it("allows requests up to the limit, then blocks", async () => {
    const results = [];
    for (let request = 0; request < 4; request += 1) results.push(await consumeRateLimit("login:a", rule));

    expect(results.map((result) => result.allowed)).toEqual([true, true, true, false]);
  });

  it("counts every concurrent request", async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => consumeRateLimit("login:a", rule)));

    expect(results.filter((result) => result.allowed)).toHaveLength(rule.limit);
    expect(await prisma.rateLimit.findUnique({ where: { key: "login:a" } })).toMatchObject({ count: 10 });
  });

  it("counts each key separately", async () => {
    await prisma.rateLimit.create({ data: { key: "login:a", count: rule.limit, windowStart: new Date() } });

    const blocked = await consumeRateLimit("login:a", rule);
    const allowed = await consumeRateLimit("login:b", rule);

    expect([blocked.allowed, allowed.allowed]).toEqual([false, true]);
  });

  it("starts a new window once the old one has passed", async () => {
    const expired = new Date(Date.now() - 2 * rule.windowSeconds * 1000);
    await prisma.rateLimit.create({ data: { key: "login:a", count: 50, windowStart: expired } });

    const result = await consumeRateLimit("login:a", rule);

    expect(result.allowed).toBe(true);
    expect(await prisma.rateLimit.findUnique({ where: { key: "login:a" } })).toMatchObject({ count: 1 });
  });

  it("reports the time left in the current window", async () => {
    const halfway = new Date(Date.now() - 30_000);
    await prisma.rateLimit.create({ data: { key: "login:a", count: rule.limit, windowStart: halfway } });

    const { retryAfterSeconds } = await consumeRateLimit("login:a", rule);

    expect(retryAfterSeconds).toBeGreaterThan(20);
    expect(retryAfterSeconds).toBeLessThanOrEqual(31);
  });
});

describe("deleteOldIpAddresses", () => {
  it("deletes only IP addresses, a day after their limit began", async () => {
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);
    await prisma.rateLimit.createMany({
      data: [
        { key: "login:203.0.113.7", count: 1, windowStart: hoursAgo(25) },
        { key: "forgot-password:203.0.113.7", count: 1, windowStart: hoursAgo(25) },
        { key: "login:203.0.113.8", count: 1, windowStart: hoursAgo(23) },
        { key: "login-device:a", count: 1, windowStart: hoursAgo(25) },
        { key: "photo-upload", count: 1, windowStart: hoursAgo(25) },
      ],
    });

    await deleteOldIpAddresses();

    const kept = await prisma.rateLimit.findMany({ select: { key: true }, orderBy: { key: "asc" } });
    expect(kept.map(({ key }) => key).sort()).toEqual(["login-device:a", "login:203.0.113.8", "photo-upload"].sort());
  });
});
