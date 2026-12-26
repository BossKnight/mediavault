import { expect, it } from "vitest";
import { readScreenDetails } from "@/lib/external-apis/tmdb-screen";
import { screenData } from "@/lib/screen-details";

it("stores only what the provider says, so a refresh keeps the rest", () => {
  const screen = readScreenDetails({ id: 1, runtime: 90, production_companies: [] }, "MOVIE");

  expect(screenData(screen)).toEqual({ runtimeMinutes: 90 });
  expect(screenData(undefined)).toEqual({});
});
