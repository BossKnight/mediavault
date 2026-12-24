// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LAYOUT_COOKIE } from "@/lib/catalog-params";
import { useLayoutPreference } from "@/lib/layout-preference";

afterEach(() => {
  document.cookie = `${LAYOUT_COOKIE}=; max-age=0; path=/`;
});

describe("useLayoutPreference", () => {
  it("uses the server's layout when none is saved", () => {
    const { result } = renderHook(() => useLayoutPreference("grid"));

    expect(result.current[0]).toBe("grid");
  });

  it("keeps a change when the page comes back as first rendered", () => {
    const first = renderHook(() => useLayoutPreference("grid"));
    act(() => first.result.current[1]("list"));
    first.unmount();

    const { result } = renderHook(() => useLayoutPreference("grid"));

    expect(result.current[0]).toBe("list");
  });
});
