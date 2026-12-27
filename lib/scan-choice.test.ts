import { describe, expect, it } from "vitest";
import { type ScanChoice, readScanChoice, writeScanChoice } from "@/lib/scan-choice";

describe("the remembered scan choice", () => {
  it.each<ScanChoice>([
    { mediaType: "MOVIE", format: "Blu-Ray" },
    { mediaType: "TV", format: null },
    { mediaType: "GAME", format: "Atari: Lynx; 50% off" },
  ])("comes back as it was picked: %o", (choice) => {
    expect(readScanChoice(writeScanChoice(choice))).toEqual(choice);
  });

  it.each(["BOOK", "COMIC", "MANGA"] as const)("leaves out the format of a %s, so its listing can settle it", (mediaType) => {
    expect(writeScanChoice({ mediaType, format: "Hardcover" })).not.toContain("Hardcover");
    // Also when the cookie was edited to hold one.
    expect(readScanChoice(`${mediaType}:Hardcover`)).toEqual({ mediaType, format: null });
  });

  it.each([undefined, "", "VINYL:LP", ":DVD"])("starts at movies when nothing usable is saved: %s", (saved) => {
    expect(readScanChoice(saved)).toEqual({ mediaType: "MOVIE", format: null });
  });

  it.each(["MOVIE:Betamax", `GAME:${"x".repeat(500)}`, "GAME:  "])("drops a format that can't be used: %s", (saved) => {
    expect(readScanChoice(saved).format).toBeNull();
  });
});
