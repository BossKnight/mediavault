import { afterEach, describe, expect, it, vi } from "vitest";
import { isSignupAllowed } from "@/lib/signup-access";

afterEach(() => vi.unstubAllEnvs());

describe("isSignupAllowed", () => {
  it("allows only listed emails, ignoring case and spaces", () => {
    vi.stubEnv("SIGNUP_ALLOWED_EMAILS", " Owner@Example.com , family@example.com,");

    expect(isSignupAllowed("owner@example.com")).toBe(true);
    expect(isSignupAllowed("Family@Example.com")).toBe(true);
    expect(isSignupAllowed("stranger@example.com")).toBe(false);
  });

  it.each(["", " , "])("is closed in production when the list is %j", (list) => {
    vi.stubEnv("SIGNUP_ALLOWED_EMAILS", list);
    vi.stubEnv("NODE_ENV", "production");

    expect(isSignupAllowed("owner@example.com")).toBe(false);
  });

  it("is open in development without a list", () => {
    vi.stubEnv("SIGNUP_ALLOWED_EMAILS", "");
    vi.stubEnv("NODE_ENV", "development");

    expect(isSignupAllowed("owner@example.com")).toBe(true);
  });
});
