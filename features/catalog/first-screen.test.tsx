// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FirstScreen } from "@/features/catalog/first-screen";

// jsdom has no layout or downloads, so each test says where the covers are and which have arrived.
const SCREEN_HEIGHT = 800;
const loadedCovers = new Set<string>();

function coverTop(image: Element): number {
  return Number(image.getAttribute("data-top"));
}

beforeEach(() => {
  loadedCovers.clear();
  vi.stubGlobal("innerHeight", SCREEN_HEIGHT);
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockImplementation(function (this: HTMLImageElement) {
    return loadedCovers.has(this.alt);
  });
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
    const top = coverTop(this);
    return [{ top, bottom: top + 180 }] as unknown as DOMRectList;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const covers = (
  <>
    {/* eslint-disable @next/next/no-img-element -- stand-ins for the covers a list draws */}
    <img alt="first" data-top={100} />
    <img alt="second" data-top={600} />
    <img alt="below the screen" data-top={SCREEN_HEIGHT + 100} />
    {/* eslint-enable @next/next/no-img-element */}
  </>
);

function renderScreen(isLoading = false) {
  const onLoaded = vi.fn();
  const view = (loading: boolean) => (
    <FirstScreen isLoading={loading} onLoaded={onLoaded}>
      {covers}
    </FirstScreen>
  );
  const { container, rerender, getByAltText } = render(view(isLoading));
  const finishCover = (name: string, event: "load" | "error" = "load") => {
    loadedCovers.add(name);
    fireEvent[event](getByAltText(name));
  };
  return {
    onLoaded,
    finishCover,
    setLoading: (loading: boolean) => rerender(view(loading)),
    isHolding: () => container.querySelector("[data-holding-covers]") !== null,
  };
}

describe("FirstScreen", () => {
  it("holds the covers below until every cover on screen has arrived", () => {
    const { onLoaded, finishCover, isHolding } = renderScreen();

    finishCover("first");
    expect(isHolding()).toBe(true);
    expect(onLoaded).not.toHaveBeenCalled();

    finishCover("second");
    expect(isHolding()).toBe(false);
    expect(onLoaded).toHaveBeenCalledOnce();
  });

  it("doesn't wait for a cover that fails", () => {
    const { finishCover, isHolding } = renderScreen();

    finishCover("first");
    finishCover("second", "error");

    expect(isHolding()).toBe(false);
  });

  it("stops holding as soon as the user scrolls, but still waits to report", () => {
    const { onLoaded, finishCover, isHolding } = renderScreen();

    fireEvent.scroll(window);
    expect(isHolding()).toBe(false);
    expect(onLoaded).not.toHaveBeenCalled();

    finishCover("first");
    finishCover("second");
    expect(onLoaded).toHaveBeenCalledOnce();
  });

  it("doesn't hold anything when the covers are already there", () => {
    loadedCovers.add("first").add("second");

    const { onLoaded, isHolding } = renderScreen();

    expect(isHolding()).toBe(false);
    expect(onLoaded).toHaveBeenCalledOnce();
  });

  it("reports again once a new list has replaced the old one, without hiding covers", () => {
    loadedCovers.add("first").add("second");
    const { onLoaded, setLoading, isHolding } = renderScreen(true);
    expect(onLoaded).not.toHaveBeenCalled();

    setLoading(false);
    setLoading(true);
    setLoading(false);

    expect(onLoaded).toHaveBeenCalledTimes(2);
    expect(isHolding()).toBe(false);
  });
});
