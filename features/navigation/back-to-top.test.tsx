// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop } from "@/features/navigation/back-to-top";

let prefersReducedMotion: boolean;
const scrollTo = vi.fn();

beforeEach(() => {
  prefersReducedMotion = false;
  vi.stubGlobal("matchMedia", () => ({ matches: prefersReducedMotion }));
  vi.stubGlobal("scrollTo", scrollTo);
});

afterEach(() => {
  vi.unstubAllGlobals();
  scrollTo.mockReset();
});

const findButton = () => screen.queryByRole("button", { name: "Back to top" });

function renderPage() {
  render(
    <BackToTop>
      <div data-below-top-section>Titles</div>
    </BackToTop>,
  );
}

/** Scrolls until the titles start this far below the top of the window. */
function scrollTitlesTo(top: number) {
  vi.spyOn(screen.getByText("Titles"), "getBoundingClientRect").mockReturnValue(new DOMRect(0, top, 100, 100));
  act(() => window.dispatchEvent(new Event("scroll")));
}

describe("BackToTop", () => {
  it("shows the button only while everything above the titles is out of view", () => {
    renderPage();
    expect(findButton()).not.toBeInTheDocument();

    scrollTitlesTo(1);
    expect(findButton()).not.toBeInTheDocument();

    scrollTitlesTo(-1);
    expect(findButton()).toBeInTheDocument();

    scrollTitlesTo(1);
    expect(findButton()).not.toBeInTheDocument();
  });

  it("stays hidden on a page with no top section", () => {
    render(<BackToTop>Sign in</BackToTop>);

    act(() => window.dispatchEvent(new Event("scroll")));

    expect(findButton()).not.toBeInTheDocument();
  });

  it("scrolls smoothly to the top and moves focus there", () => {
    renderPage();
    scrollTitlesTo(-1);

    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    expect(screen.getByText("Top of page")).toHaveFocus();
  });

  it("jumps to the top when the device asks for less motion", () => {
    prefersReducedMotion = true;
    renderPage();
    scrollTitlesTo(-1);

    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });
});
