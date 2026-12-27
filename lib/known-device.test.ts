import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDeviceCookie, readDeviceId } from "@/lib/known-device";

const EMAIL = "reader@example.com";

beforeEach(() => vi.stubEnv("NEXTAUTH_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("readDeviceId", () => {
  it("recognizes a browser marked for the account", () => {
    const { value } = createDeviceCookie(EMAIL);

    expect(readDeviceId(value, EMAIL)).toBe(value.split(".")[0]);
  });

  it("refuses another account's cookie", () => {
    expect(readDeviceId(createDeviceCookie("other@example.com").value, EMAIL)).toBeNull();
  });

  it("refuses a cookie signed with another secret", () => {
    const { value } = createDeviceCookie(EMAIL);
    vi.stubEnv("NEXTAUTH_SECRET", "new-secret");

    expect(readDeviceId(value, EMAIL)).toBeNull();
  });

  it("refuses a changed device id", () => {
    const [, signature] = createDeviceCookie(EMAIL).value.split(".");

    expect(readDeviceId(`another-device.${signature}`, EMAIL)).toBeNull();
  });

  it.each([undefined, "", "nonsense", ".", "a.b"])("refuses %j", (value) => {
    expect(readDeviceId(value, EMAIL)).toBeNull();
  });
});

describe("createDeviceCookie", () => {
  it("is hidden from scripts and only sent to the sign-in routes", () => {
    expect(createDeviceCookie(EMAIL)).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/api/auth" });
  });

  it("needs HTTPS in production", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(createDeviceCookie(EMAIL).secure).toBe(true);
  });
});
