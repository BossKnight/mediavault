import { describe, expect, it } from "vitest";
import { readTranslators } from "@/lib/external-apis/translators";

describe("readTranslators", () => {
  it("lists the contributors who translated, over the title page's wording", () => {
    const contributors = [
      { name: "Corngold, Stanley", role: "Translator" },
      { name: "Someone Else", role: "Editor" },
    ];

    expect(readTranslators({ contributors, by_statement: "translated by X" })).toEqual(["Stanley Corngold"]);
  });

  it.each([
    ["Albert Camus ; translated from the French by Matthew Ward.", ["Matthew Ward"]],
    ["by Franz Kafka ; translated by Willa and Edwin Muir ; edited by Y", ["Willa", "Edwin Muir"]],
    ["translated and edited by Stanley Corngold, with an introduction by Z", ["Stanley Corngold"]],
    ["[a new translation by R. Pevear & L. Volokhonsky]", ["R. Pevear", "L. Volokhonsky"]],
    ["R.L. Stine.", []],
    [undefined, []],
  ])("reads %j as %j", (by_statement, translators) => {
    expect(readTranslators({ by_statement })).toEqual(translators);
  });
});
