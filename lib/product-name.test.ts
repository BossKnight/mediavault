import { describe, expect, it } from "vitest";
import { readProductName } from "@/lib/product-name";

describe("readProductName for discs", () => {
  it.each([
    ["Alien", "Alien", [], null],
    ["Alien [Blu-ray] [1979]", "Alien", ["Blu-Ray"], 1979],
    ["Alien (4K Ultra HD + Blu-ray + Digital HD)", "Alien", ["4K UHD", "Blu-Ray"], null],
    ["Dune 4K Ultra HD Blu-ray", "Dune", ["4K UHD"], null],
    ["The Matrix - DVD Widescreen", "The Matrix", ["DVD"], null],
    ["Jaws 30th Anniversary Edition DVD", "Jaws", ["DVD"], null],
    ["Blade Runner 2049 (Blu-ray)", "Blade Runner 2049", ["Blu-Ray"], null],
    ["DVD", "DVD", ["DVD"], null],
  ])("reads %s", (name, title, formats, year) => {
    expect(readProductName(name, "MOVIE")).toMatchObject({ title, formats, year });
  });

  it.each([
    ["Friends: The Complete Fifth Season (DVD)", "Friends", [5], false],
    ["The Office - Season 3 [Blu-ray]", "The Office", [3], false],
    ["Breaking Bad: The Complete Series (Blu-ray)", "Breaking Bad", [], true],
    ["Firefly", "Firefly", [], false],
  ])("reads the seasons in %s", (name, title, seasons, completeSeries) => {
    expect(readProductName(name, "TV")).toMatchObject({ title, seasons, completeSeries });
  });
});

describe("readProductName for games", () => {
  it.each([
    ["Halo 3 - Xbox 360", "Halo 3", ["Xbox 360"]],
    ["Super Mario Odyssey (Nintendo Switch)", "Super Mario Odyssey", ["Switch"]],
    ["Gran Turismo 4 for Sony PlayStation 2", "Gran Turismo 4", ["PS2"]],
    ["Grand Theft Auto V PS4", "Grand Theft Auto V", ["PS4"]],
    ["Evil Genesis", "Evil Genesis", []],
    ["Skyrim Special Edition - PlayStation 4", "Skyrim Special Edition", ["PS4"]],
  ])("reads %s", (name, title, formats) => {
    expect(readProductName(name, "GAME")).toMatchObject({ title, formats });
  });
});
