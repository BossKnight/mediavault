import { describe, expect, it } from "vitest";
import { MAX_PLOT_LENGTH, toPlot } from "@/lib/plot";

describe("toPlot", () => {
  it.each([null, "", "  \n "])("has nothing to say about %j", (description) => {
    expect(toPlot(description, "MOVIE")).toBeNull();
  });

  it("leaves a short plot as it is", () => {
    const plot = "Special forces chase a virus released in Raccoon City. Dr. J. R. Smith developed it.";

    expect(toPlot(plot, "MOVIE")).toBe(plot);
    expect(toPlot(plot, "GAME")).toBe(plot);
  });

  it("drops what's said about the edition and keeps the story", () => {
    const description =
      "A deluxe edition, illustrated by J.R.R. Tolkien himself. Bilbo is a hobbit.\n\nThis edition has two maps. He meets a dragon.";

    expect(toPlot(description, "BOOK")).toBe("Bilbo is a hobbit. He meets a dragon.");
  });

  it("finds no plot in a text that's only about the edition", () => {
    expect(toPlot("A new series of classic fiction in flexi leather-look binding.", "BOOK")).toBeNull();
  });

  it("drops a game's release history", () => {
    const description = "Spyro is a video game developed by Insomniac Games. Spyro frees the dragons. It received positive reviews.";

    expect(toPlot(description, "GAME")).toBe("Spyro frees the dragons.");
  });

  it("uses the plot section when a game's text has one", () => {
    const description = "The seventh game.\n###Plot\nKain rules Nosgoth.\nRaziel hunts him.\n###Gameplay\nSolve puzzles.";

    expect(toPlot(description, "GAME")).toBe("Kain rules Nosgoth. Raziel hunts him.");
  });

  it("reads HTML and its codes as text", () => {
    expect(toPlot("<p>Sun &amp; fun.</p>", "MOVIE")).toBe("Sun & fun.");
  });

  it("stops at the last whole sentence that fits", () => {
    const sentence = `${"word ".repeat(49)}end.`;

    expect(toPlot(`${sentence} W${sentence} W${sentence}`, "BOOK")).toBe(`${sentence} W${sentence}`);
  });

  it("shortens a single long sentence between words", () => {
    const plot = toPlot("word ".repeat(300), "BOOK")!;

    expect(plot.length).toBeLessThanOrEqual(MAX_PLOT_LENGTH);
    expect(plot).toMatch(/word…$/);
  });
});
