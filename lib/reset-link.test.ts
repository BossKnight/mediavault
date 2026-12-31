import { describe, expect, it } from "vitest";
import { readResetToken, resetLink } from "@/lib/reset-link";

const TOKEN = "eyJ1c2VySWQiOiJhIn0.a-b_c";

describe("reset links", () => {
  it("keep the token after #, where it can be read back", () => {
    const link = new URL(resetLink("https://vault.example", TOKEN));

    expect(link.origin + link.pathname + link.search).toBe("https://vault.example/reset-password");
    expect(readResetToken(link.hash)).toBe(TOKEN);
  });

  it.each(["", "#", "#token=", "#other=1"])("have no token in %j", (hash) => {
    expect(readResetToken(hash)).toBeNull();
  });
});
