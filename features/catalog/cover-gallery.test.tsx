// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { CoverGallery } from "@/features/catalog/cover-gallery";

const front = { id: "front", url: "/api/images/front" };
const back = { id: "back", url: "/api/images/back" };

describe("CoverGallery", () => {
  it("shows the cover once, then the other photos", () => {
    render(<CoverGallery entry={makeEntry("MOVIE", { images: [front, back], coverUrlOverride: front.url })} />);

    expect(screen.getByRole("img", { name: "Cover" }).querySelector("img")).toHaveAttribute("src", front.url);
    expect(screen.getByRole("img", { name: "Photo 1" }).querySelector("img")).toHaveAttribute("src", back.url);
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous photo" })).toBeDisabled();
  });

  it("has nothing to step through with only a cover", () => {
    render(<CoverGallery entry={makeEntry("MOVIE", { images: [front], coverUrlOverride: front.url })} />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});
