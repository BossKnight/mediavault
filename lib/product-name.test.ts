import { describe, expect, it } from "vitest";
import { readProductName } from "@/lib/product-name";

// Most of these are real names from UPCitemdb.
describe("readProductName for discs", () => {
  it.each([
    ["Alien", "Alien", [], null],
    ["Alien [Blu-ray] [1979]", "Alien", ["Blu-Ray"], 1979],
    ["Alien (4K Ultra HD + Blu-ray + Digital HD)", "Alien", ["4K UHD", "Blu-Ray"], null],
    ["Dune 4K Ultra HD Blu-ray", "Dune", ["4K UHD"], null],
    ["The Matrix - DVD Widescreen", "The Matrix", ["DVD"], null],
    ["Jaws 30th Anniversary Edition DVD", "Jaws", ["DVD"], null],
    ["Blade Runner 2049 (Blu-ray)", "Blade Runner 2049", ["Blu-Ray"], null],
    ["Jaws [Includes Digital Copy] [Blu-ray] [1975]", "Jaws", ["Blu-Ray"], 1975],
    ["Jaws (Blu-ray/DVD, 2012, 2-Disc Set, Universal 100th Anniversary Includes...", "Jaws", ["Blu-Ray", "DVD"], null],
    ["Matrix: 10th Anniversary [Blu-ray]", "Matrix", ["Blu-Ray"], null],
    ["DVD", "DVD", ["DVD"], null],
  ])("reads %s", (name, title, formats, year) => {
    expect(readProductName(name, "MOVIE")).toMatchObject({ title, formats, year });
  });

  it.each([
    ["Friends: The Complete Fifth Season (DVD)", "Friends", [5], false],
    ["The Office - Season 3 [Blu-ray]", "The Office", [3], false],
    ["Breaking Bad: The Complete Series (Blu-ray)", "Breaking Bad", [], true],
    ["Warner Home Video ER: The Complete Series (All 331 Episodes) DVD Box Set", "ER", [], true],
    ["The Dukes of Hazzard: The Complete TV Series", "The Dukes of Hazzard", [], true],
    ["Boston Legal Season 1-5 DVD Complete Collection", "Boston Legal", [1, 2, 3, 4, 5], false],
    ["ER: The Complete Tenth Season [WS] [6 Discs] [DVD]", "ER", [10], false],
    ["Firefly", "Firefly", [], false],
    ["Lost: Season One [DVD]", "Lost", [1], false],
    ["Lost: Seasons 1 & 2 (DVD)", "Lost", [1, 2], false],
    ["Lost: Seasons One and Two DVD", "Lost", [1, 2], false],
    ["Lost: Season 1, 2, and 3 DVD", "Lost", [1, 2, 3], false],
    ["Lost Seasons 1 to 3", "Lost", [1, 2, 3], false],
    ["Lost Season 2, 6 Disc Set", "Lost", [2], false],
    ["Lost Season 1 - 2-Disc Set", "Lost", [1], false],
    ["Lost Season 2, 5 DVDs", "Lost", [2], false],
    ["Lost Season 3 Disc 2", "Lost", [3], false],
    ["Lost Season 1 & Heroes", "Lost", [1], false],
    ["24: Season One", "24", [1], false],
    ["Doctor Who: Series Four", "Doctor Who", [4], false],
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
    ["Hitman: Absolution Standard Edition - Xbox 360", "Hitman: Absolution", ["Xbox 360"]],
    ["Battlefield 3 (Platinum Hits) - Xbox 360", "Battlefield 3", ["Xbox 360"]],
    ["Red Dead Redemption Xbox 360", "Red Dead Redemption", ["Xbox 360"]],
    ["Activision Deadpool (Xbox 360)", "Deadpool", ["Xbox 360"]],
    ["Capcom vs. SNK 2 - PlayStation 2", "Capcom vs. SNK 2", ["PS2"]],
    ["Final Fantasy V (Nintendo Super Famicom)", "Final Fantasy V", ["Super Famicom"]],
    ["Evil Genesis", "Evil Genesis", []],
    ["PlayStation All-Stars Battle Royale - PlayStation 3", "PlayStation All-Stars Battle Royale", ["PS3"]],
    ["Who Wants to be a Millionaire? - New Edition - PlayStation 5", "Who Wants to be a Millionaire? - New Edition", ["PS5"]],
    ["Who Wants to be a Millionaire? Edition - PlayStation 5, Pre-Owned", "Who Wants to be a Millionaire? Edition", ["PS5"]],
    ["850024479340 Who Wants to Be a Millionaire Edition PS5 Game", "Who Wants to Be a Millionaire Edition", ["PS5"]],
    ["PS5 WHO WANTS TO BE A MILLIONAIRE? NEW ED", "WHO WANTS TO BE A MILLIONAIRE? NEW ED", ["PS5"]],
    ["Wheel of Fortune Ubisoft Xbox One 50012", "Wheel of Fortune", ["Xbox One"]],
    ["Who Wants to be a Millionaire?: New Edition Maximum Games PlayStation 5 85002", "Who Wants to be a Millionaire?: New Edition", ["PS5"]],
    ["Maximum Games Who Wants to be a Millionaire?: New Edition for PlayStation 5, Trivia Game", "Who Wants to be a Millionaire?: New Edition", ["PS5"]],
    ["Tomb Raider - Square Enix, Inc. - Xbox 360", "Tomb Raider", ["Xbox 360"]],
    ["Minecraft: Wii U Edition - Nintendo Wii U", "Minecraft: Wii U Edition", ["Wii U"]],
    ["Minecraft - PS3 Edition", "Minecraft: PlayStation 3 Edition", ["PS3"]],
    ["Minecraft: New Nintendo 3DS Edition", "Minecraft: New Nintendo 3DS Edition", ["3DS"]],
    ["Resident Evil 4: Wii Edition (Nintendo Wii)", "Resident Evil 4: Wii Edition", ["Wii"]],
    ["Halo 4 Limited Edition - Xbox 360", "Halo 4 Limited Edition", ["Xbox 360"]],
    ["Mario Kart Wii - Nintendo Wii", "Mario Kart Wii", ["Wii"]],
    ["Super Mario 3D World (Nintendo Wii U)", "Super Mario 3D World", ["Wii U"]],
    ["Marvel vs. Capcom - Dreamcast", "Marvel vs. Capcom", ["Dreamcast"]],
    ["Skyrim Special Edition - PlayStation 4", "Skyrim Special Edition", ["PS4"]],
  ])("reads %s", (name, title, formats) => {
    expect(readProductName(name, "GAME")).toMatchObject({ title, formats });
  });
});
