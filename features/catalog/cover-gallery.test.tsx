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

  it("shows a game's boxes for its other platforms before the photos", () => {
    const boxes = ["PS2", "Xbox"].map((platform) => ({
      platform,
      url: `https://images.launchbox-app.com/${platform}.jpg`,
      shape: 0.71,
    }));
    render(<CoverGallery entry={makeEntry("GAME", { boxes, images: [back] })} />);

    const labels = screen.getAllByRole("img", { name: /./ }).map((slide) => slide.getAttribute("aria-label"));
    expect(labels).toEqual(["Cover", "Xbox box", "Photo 1"]);
  });
});
