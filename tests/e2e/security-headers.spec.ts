import { expect, test } from "@playwright/test";

for (const path of ["/login", "/vault", "/api/catalog", "/manifest.webmanifest"]) {
  test(`sends the security headers with ${path}`, async ({ request }) => {
    const response = await request.get(path);

    const headers = response.headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["permissions-policy"]).toContain("camera=(self)");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
}
