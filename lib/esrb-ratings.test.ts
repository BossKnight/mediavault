import { describe, expect, it } from "vitest";
import { toEsrbRating } from "@/lib/esrb-ratings";

describe("toEsrbRating", () => {
  it.each([
    ["Everyone", "E"],
    ["Everyone 10+", "E10+"],
    ["Teen", "T"],
    ["Mature", "M"],
    ["Adults Only", "AO"],
    ["E10+", "E10+"],
    ["k-a", "K-A"],
  ])("reads %j as %j", (name, rating) => {
    expect(toEsrbRating(name)).toBe(rating);
  });

  it.each(["Rating Pending", "RP", "PEGI 12", "", null, undefined])("has no rating for %j", (name) => {
    expect(toEsrbRating(name)).toBeNull();
  });
});
