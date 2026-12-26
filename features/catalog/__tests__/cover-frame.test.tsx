// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CoverFrame } from "@/features/catalog/cover-frame";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";

it("shows the title in place of a cover that fails to load", () => {
  const entry = makeEntry("MOVIE", { titleOverride: "Alien", coverUrlOverride: "https://example.com/gone.jpg" });
  const { container } = render(<CoverFrame entry={entry} sizes="100px" />);
  const cover = container.querySelector("img");
  expect(screen.queryByText("Alien")).not.toBeInTheDocument();

  if (cover) fireEvent.error(cover);

  expect(screen.getByText("Alien")).toBeInTheDocument();
});

describe("a game's box", () => {
  const n64 = { platform: "N64", url: "https://images.launchbox-app.com/n64.jpg", shape: 1.4 };
  const ps1 = { platform: "PS1", url: "https://images.launchbox-app.com/ps1.jpg", shape: 1 };
  const game = makeEntry("GAME", { boxes: [n64, ps1] });
  game.mediaItem.coverUrl = "https://images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg";
  const renderFrame = (fields = {}) => render(<CoverFrame entry={{ ...game, ...fields }} sizes="100px" />).container;
  const frameShape = (container: HTMLElement) => (container.firstElementChild as HTMLElement).style.aspectRatio;
  const address = (container: HTMLElement) => decodeURIComponent(container.querySelector("img")?.src ?? "");

  it("shows the first copy's in its own shape, or the filtered platform's", () => {
    const first = renderFrame();
    const filtered = renderFrame({ boxPlatform: "PS1" });

    expect(address(first)).toContain(n64.url);
    expect(frameShape(first)).toMatch(/^1\.4/);
    expect(address(filtered)).toContain(ps1.url);
    expect(frameShape(filtered)).toMatch(/^1( |$)/);
  });

  it("shows the title's other cover on a platform without one, or when the scan is gone", () => {
    const other = renderFrame({ boxPlatform: "PC" });
    const failing = renderFrame();
    fireEvent.error(failing.querySelector("img")!);

    expect(address(other)).toContain("images.igdb.com");
    expect(address(failing)).toContain("images.igdb.com");
  });

  it("gives way to a cover the user chose", () => {
    expect(address(renderFrame({ coverUrlOverride: "https://example.com/mine.jpg" }))).toBe("https://example.com/mine.jpg");
  });
});
