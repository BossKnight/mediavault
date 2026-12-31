import { describe, expect, it } from "vitest";
import { withVerifiedServer } from "@/lib/database-url";

describe("withVerifiedServer", () => {
  it("checks a remote server's certificate, keeping the rest of the address", () => {
    expect(withVerifiedServer("postgresql://app:p%40ss@db.example/main?sslmode=require&channel_binding=require")).toBe(
      "postgresql://app:p%40ss@db.example/main?sslmode=require&channel_binding=require&sslaccept=strict",
    );
  });

  it("never falls back to an unencrypted connection", () => {
    expect(withVerifiedServer("postgresql://app:x@db.example/main")).toBe(
      "postgresql://app:x@db.example/main?sslmode=require&sslaccept=strict",
    );
  });

  it.each([
    "postgresql://app:x@localhost:5432/main",
    "postgresql://app:x@127.0.0.1:5432/main",
    "postgresql://app:x@db.example/main?sslaccept=accept_invalid_certs",
    "not an address",
    "",
  ])("leaves %j alone", (address) => {
    expect(withVerifiedServer(address)).toBe(address);
  });
});
