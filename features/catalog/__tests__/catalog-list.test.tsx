// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CatalogList } from "@/features/catalog/catalog-list";
import type { CatalogEntry } from "@/types/media";

function entry(fields: Partial<CatalogEntry> = {}, media: Partial<CatalogEntry["mediaItem"]> = {}) {
  return {
    id: "entry",
    platforms: ["Blu-Ray"],
    titleOverride: null,
    coverUrlOverride: null,
    ...fields,
    mediaItem: {
      id: "item",
      mediaType: "MOVIE",
      title: "Alien",
      releaseDate: "1979-05-25T00:00:00.000Z",
      coverUrl: null,
      genres: ["Horror", "Science Fiction"],
      ...media,
    },
  } as CatalogEntry;
}

const cellTexts = () =>
  within(screen.getAllByRole("row")[1]!)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);

describe("CatalogList", () => {
  it("shows a renamed title instead of the provider's", () => {
    render(<CatalogList entries={[entry({ titleOverride: "Alien (Director's Cut)" })]} onSelect={() => {}} />);

    expect(screen.getByRole("button", { name: "Alien (Director's Cut)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Alien" })).not.toBeInTheDocument();
  });

  it("shows the corrected cover", () => {
    const { container } = render(
      <CatalogList entries={[entry({ coverUrlOverride: "https://example.com/mine.jpg" })]} onSelect={() => {}} />,
    );

    expect(container.querySelector("img")).toHaveAttribute("src", "https://example.com/mine.jpg");
  });

  it("shows the year and at most three genres", () => {
    render(<CatalogList entries={[entry({}, { genres: ["A", "B", "C", "D"] })]} onSelect={() => {}} />);

    expect(cellTexts()).toContain("1979");
    expect(cellTexts()).toContain("A, B, C");
  });

  it("copes with a missing year and no genres", () => {
    render(<CatalogList entries={[entry({}, { releaseDate: null, genres: [] })]} onSelect={() => {}} />);

    expect(cellTexts()).toContain("Unknown");
    expect(cellTexts()).toContain("None");
  });

  it("shows IMDb ratings to one decimal, only where asked", () => {
    const rated = entry({}, { imdbRating: 8 });
    const { rerender } = render(<CatalogList entries={[rated]} onSelect={() => {}} showImdbRating />);
    expect(screen.getByRole("columnheader", { name: "IMDb" })).toBeInTheDocument();
    expect(cellTexts()).toContain("IMDb rating 8.0");

    rerender(<CatalogList entries={[rated]} onSelect={() => {}} />);
    expect(screen.queryByRole("columnheader", { name: "IMDb" })).not.toBeInTheDocument();
  });

  it("shows formats only where asked", () => {
    const { rerender } = render(<CatalogList entries={[entry()]} onSelect={() => {}} showPlatform />);
    expect(screen.getByRole("columnheader", { name: "Format" })).toBeInTheDocument();
    expect(cellTexts()).toContain("Blu-Ray");

    rerender(<CatalogList entries={[entry()]} onSelect={() => {}} />);
    expect(screen.queryByRole("columnheader", { name: "Format" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Blu-Ray/)).not.toBeInTheDocument();
  });

  it("reads several formats as a list and shows each on its own", () => {
    render(<CatalogList entries={[entry({ platforms: ["4K UHD", "DVD"] })]} onSelect={() => {}} showPlatform />);

    expect(cellTexts()).toContain("4K UHD, DVD");
  });

  it("shows the seasons owned of a TV show, and nothing when none are recorded", () => {
    const show = (id: string, fields: Partial<CatalogEntry>) =>
      entry({ id, platforms: ["DVD"], ownedSeasons: [], completeSeries: false, ...fields }, { mediaType: "TV", title: id });
    render(
      <CatalogList
        entries={[
          show("Complete show", { completeSeries: true }),
          show("Partial show", { ownedSeasons: [1, 2, 3] }),
          show("Unrecorded show", {}),
        ]}
        onSelect={() => {}}
        showPlatform
      />,
    );
    const formats = screen.getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell").at(-1)?.textContent);

    expect(formats).toEqual(["DVDComplete", "DVDSeasons 1–3", "DVD"]);
  });

  it("says a wished-for format is wanted", () => {
    const wished = entry({ ownership: "WISHLIST", wantedFormat: "DVD", platforms: [] });
    render(<CatalogList entries={[wished]} onSelect={() => {}} variant="wishlist" showPlatform platformLabel="Wanted" />);

    expect(screen.getByRole("columnheader", { name: "Wanted" })).toBeInTheDocument();
    expect(cellTexts()).toContain("DVD");
  });

  it("shows a comic's publisher only where asked", () => {
    const comic = { seriesName: "Hellboy", seriesStartYear: 1994, issueNumber: "1", publisher: "Dark Horse Comics" };
    const hellboy = entry({}, { mediaType: "COMIC", comic });
    const { rerender } = render(<CatalogList entries={[hellboy]} onSelect={() => {}} showPublisher />);
    expect(screen.getByRole("columnheader", { name: "Publisher" })).toBeInTheDocument();
    expect(cellTexts()).toContain("Dark Horse Comics");

    rerender(<CatalogList entries={[hellboy]} onSelect={() => {}} />);
    expect(screen.queryByText(/Dark Horse/)).not.toBeInTheDocument();
  });

  it("puts each author's books under their name", () => {
    const stine = { name: "R.L. Stine", filedAs: "Stine, R.L." };
    const books = [
      entry({ id: "1" }, { mediaType: "BOOK", title: "Ghost Beach", author: stine }),
      entry({ id: "2" }, { mediaType: "BOOK", title: "Go Eat Worms!", author: stine }),
      entry({ id: "3" }, { mediaType: "BOOK", title: "Beowulf", author: null }),
    ];

    render(<CatalogList entries={books} onSelect={() => {}} showAuthor groupBy="author" />);

    expect(screen.getAllByRole("rowheader").map((heading) => heading.textContent)).toEqual([
      "Stine, R.L.",
      "Unknown author",
    ]);
    expect(screen.getAllByRole("cell", { name: "R.L. Stine" })).toHaveLength(2);
  });

  it.each([
    { groupBy: "author" as const, line: "Goosebumps #22 · 1994 · Horror" },
    { groupBy: null, line: "Goosebumps #22 · R.L. Stine · 1994 · Horror" },
  ])("sums up a book in one line for phones, grouped by $groupBy", ({ groupBy, line }) => {
    const book = entry(
      { seriesNumber: "Goosebumps #22", shortGenres: ["Horror"] },
      {
        mediaType: "BOOK",
        title: "Ghost Beach",
        author: { name: "R.L. Stine", filedAs: "Stine, R.L." },
        releaseDate: "1994-08-01T00:00:00.000Z",
        genres: ["Horror tales", "Ventriloquism"],
      },
    );

    render(<CatalogList entries={[book]} onSelect={() => {}} showAuthor groupBy={groupBy} />);

    expect(screen.getByText(line)).toBeInTheDocument();
  });

  it("shows a book's number in its series beside the title", () => {
    render(<CatalogList entries={[entry({ seriesNumber: "Goosebumps #21" }, { title: "Go Eat Worms!" })]} onSelect={() => {}} />);

    expect(screen.getByRole("button", { name: "Go Eat Worms!" })).toBeInTheDocument();
    expect(screen.getByText("Goosebumps #21")).toBeInTheDocument();
  });

  it("opens an item once when its title is clicked", () => {
    const onSelect = vi.fn();
    const alien = entry();
    render(<CatalogList entries={[alien]} onSelect={onSelect} />);

    fireEvent.click(screen.getByRole("button", { name: "Alien" }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(alien);
  });
});
