// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop } from "@/features/navigation/back-to-top";

let reportTopInView: (isIntersecting: boolean) => void;
let prefersReducedMotion: boolean;
const scrollTo = vi.fn();

beforeEach(() => {
  prefersReducedMotion = false;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(onChange: (changes: { isIntersecting: boolean }[]) => void) {
        reportTopInView = (isIntersecting) => act(() => onChange([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({ matches: prefersReducedMotion }));
  vi.stubGlobal("scrollTo", scrollTo);
});

afterEach(() => {
  vi.unstubAllGlobals();
  scrollTo.mockReset();
});

const findButton = () => screen.queryByRole("button", { name: "Back to top" });

describe("BackToTop", () => {
  it("shows the button only while the top of the page is out of view", () => {
    render(<BackToTop>Page</BackToTop>);
    expect(findButton()).not.toBeInTheDocument();

    reportTopInView(false);
    expect(findButton()).toBeInTheDocument();

    reportTopInView(true);
    expect(findButton()).not.toBeInTheDocument();
  });

  it("scrolls smoothly to the top and moves focus there", () => {
    render(<BackToTop>Page</BackToTop>);
    reportTopInView(false);

    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    expect(screen.getByText("Top of page")).toHaveFocus();
  });

  it("jumps to the top when the device asks for less motion", () => {
    prefersReducedMotion = true;
    render(<BackToTop>Page</BackToTop>);
    reportTopInView(false);

    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });
});
