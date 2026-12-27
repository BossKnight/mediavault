// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SavedTitleNote } from "@/features/catalog/saved-title-note";

describe("SavedTitleNote", () => {
  it.each([
    [{ ownership: "OWNED", copies: ["DVD", "4K UHD"], isByTitle: false }, "In your vault: DVD, 4K UHD"],
    [{ ownership: "OWNED", copies: [], isByTitle: false }, "In your vault"],
    [{ ownership: "OWNED", copies: ["NES"], isByTitle: true }, "Same title in your vault: NES"],
    [{ ownership: "WISHLIST", copies: [], isByTitle: false }, "On your wishlist"],
  ] as const)("describes %o", (saved, text) => {
    render(<SavedTitleNote saved={{ ...saved, copies: [...saved.copies] }} />);

    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
