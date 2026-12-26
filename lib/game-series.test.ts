import { describe, expect, it } from "vitest";
import { joinSeriesByTitle, knownGame } from "@/lib/game-series";

const inSeries = (title: string, name: string) => ({
  title,
  series: { name, followsMainFilms: false },
  isWithoutSeries: false,
});
const alone = (title: string) => ({ ...inSeries(title, title), isWithoutSeries: true });
const seriesNames = (entries: ReturnType<typeof alone>[]) => joinSeriesByTitle(entries).map(({ series }) => series.name);

describe("joinSeriesByTitle", () => {
  it("puts a game without a series with the one its title starts with, the fullest name first", () => {
    const entries = [
      inSeries("Resident Evil 4", "Resident Evil"),
      inSeries("Dragon Quest VIII", "Dragon Quest"),
      inSeries("Dragon Quest Builders 2", "Dragon Quest Builders"),
      alone("Resident Evil: Origins Collection"),
      alone("DRAGON QUEST BUILDERS"),
    ];

    expect(seriesNames(entries).slice(3)).toEqual(["Resident Evil", "Dragon Quest Builders"]);
  });

  it("matches whole words only, and never another game without a series", () => {
    const entries = [inSeries("Ico", "Ico"), alone("Icon"), alone("Jaws"), alone("Jaws Unleashed")];

    expect(seriesNames(entries)).toEqual(["Ico", "Icon", "Jaws", "Jaws Unleashed"]);
  });

  it("leaves an empty list alone", () => {
    expect(joinSeriesByTitle([])).toEqual([]);
  });
});

describe("knownGame", () => {
  it("knows RAWG's games only, since IGDB numbers its own", () => {
    expect(knownGame({ source: "RAWG", externalId: "392157" })?.originalReleaseDate).toEqual(new Date("1987-01-26"));
    expect(knownGame({ source: "IGDB", externalId: "392157" })).toBeNull();
    expect(knownGame({ source: "RAWG", externalId: "1" })).toBeNull();
  });

  it("tells apart originals and remakes that IGDB labels wrong or leaves out", () => {
    const seriesOf = (externalId: string) => knownGame({ source: "RAWG", externalId })?.seriesName;

    expect(["54821", "52623"].map(seriesOf)).toEqual(["Dragon Quest", "Tetris"]);
    expect(["397477", "586199"].map(seriesOf)).toEqual(["Resident Evil (Remake)", "Final Fantasy (Remake)"]);
  });
});
