import { describe, expect, it } from "vitest";
import { requireTestDatabaseUrl } from "@/lib/test-database-url";

describe("requireTestDatabaseUrl", () => {
  it.each([
    "postgresql://user:secret@localhost:5432/mediavault_test",
    "postgresql://user:secret@localhost:5432/mediavault_test?schema=public",
  ])("accepts a database whose name ends in _test: %s", (url) => {
    expect(requireTestDatabaseUrl(url)).toBe(url);
  });

  it.each([undefined, ""])("rejects a missing URL (%j)", (url) => {
    expect(() => requireTestDatabaseUrl(url)).toThrow("TEST_DATABASE_URL is not set");
  });

  it("rejects a malformed URL without repeating it, since it may hold a password", () => {
    expect(() => requireTestDatabaseUrl("secret")).toThrow(/^TEST_DATABASE_URL is not a valid PostgreSQL URL\.$/);
  });

  it.each([
    "postgresql://user:secret@localhost:5432/mediavault",
    "postgresql://user:secret@localhost:5432/mediavault?schema=_test",
    "postgresql://user:secret@localhost:5432",
  ])("refuses any other database: %s", (url) => {
    expect(() => requireTestDatabaseUrl(url)).toThrow("Refusing to run database tests");
  });
});
