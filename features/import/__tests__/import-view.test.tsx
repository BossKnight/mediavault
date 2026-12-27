// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { ImportView } from "@/features/import/import-view";

interface SentRequest {
  url: string;
  method: string;
  body: { title?: string; copies: { format: string }[]; ownership?: string };
}

const film = (title: string, year: number) => ({
  source: "TMDB",
  externalId: `${title}-${year}`,
  mediaType: "MOVIE",
  title,
  releaseDate: `${year}-01-01`,
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
});

const FILMS: Record<string, unknown[]> = {
  Alien: [film("Alien", 1979)],
  "The Thing": [film("The Thing", 1982), film("The Thing", 2011)],
  "Teh Matrix": [],
  Matrix: [film("The Matrix", 1999)],
};

let sent: SentRequest[];
let answerSave: (request: SentRequest) => Response;

function fetchStub(address: string, init?: RequestInit): Promise<Response> {
  const url = new URL(address, "http://test");
  if (url.pathname === "/api/search") {
    return Promise.resolve(Response.json({ results: FILMS[url.searchParams.get("q") ?? ""] ?? [] }));
  }
  const request = { url: url.pathname, method: init?.method ?? "GET", body: JSON.parse(String(init?.body)) };
  sent.push(request);
  return Promise.resolve(answerSave(request));
}

function startImport(list: string) {
  render(<ImportView />);
  fireEvent.change(screen.getByLabelText("Or paste your list"), { target: { value: list } });
  fireEvent.click(screen.getByRole("button", { name: "Find these titles" }));
}

const addButton = (name: string) => screen.findByRole("button", { name });

beforeEach(() => {
  sent = [];
  answerSave = () => Response.json({ entry: {} }, { status: 201 });
  vi.stubGlobal("fetch", fetchStub);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ImportView", () => {
  it("adds certain matches at once, and the rest once they're settled", async () => {
    startImport("Alien\nThe Thing\nTeh Matrix");
    fireEvent.click(await addButton("Add 1 title"));
    await screen.findByText("Added");
    expect(sent.map(({ body }) => body.title)).toEqual(["Alien"]);

    fireEvent.click(screen.getByRole("button", { name: "Use The Thing" }));
    fireEvent.click(screen.getByRole("button", { name: "Search for Teh Matrix" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "Matrix" } });
    fireEvent.click(dialog.getByRole("button", { name: "Search" }));
    fireEvent.click(await dialog.findByRole("button", { name: /The Matrix/ }));
    fireEvent.click(await addButton("Add 2 titles"));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Done. 3 titles in your vault."));
  });

  it("saves one entry for a title listed in two formats, and once for a repeated line", async () => {
    startImport("Title,Format\nAlien,DVD\nAlien,4K UHD\nAlien,DVD");

    fireEvent.click(await addButton("Add 3 titles"));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body.copies.map(({ format }) => format)).toEqual(["DVD", "4K UHD"]);
  });

  it("adds only the copies a title in the vault doesn't have", async () => {
    const entry = makeEntry("MOVIE", { id: "saved", copies: [copy({ format: "DVD" })] });
    answerSave = ({ url }) =>
      url === "/api/catalog" ? Response.json({ error: "Already there", entry }, { status: 409 }) : Response.json({ entry });
    startImport("Title,Format\nAlien,DVD\nAlien,4K UHD");

    fireEvent.click(await addButton("Add 2 titles"));

    expect(await screen.findAllByText("Added as another copy")).toHaveLength(2);
    expect(sent[1]).toMatchObject({ url: "/api/catalog/saved/copies", body: { copies: [{ format: "4K UHD" }] } });
  });

  it("moves a wishlist title to the vault", async () => {
    const entry = makeEntry("MOVIE", { id: "wanted", ownership: "WISHLIST" });
    answerSave = ({ url }) =>
      url === "/api/catalog" ? Response.json({ error: "On your wishlist", entry }, { status: 409 }) : Response.json({ entry });
    startImport("Title,Format\nAlien,DVD");

    fireEvent.click(await addButton("Add 1 title"));

    expect(await screen.findByText("Moved from your wishlist")).toBeInTheDocument();
    expect(sent[1]).toMatchObject({ url: "/api/catalog/wanted", method: "PUT", body: { ownership: "OWNED" } });
  });

  it("keeps a title that couldn't be added, to try again", async () => {
    answerSave = () => Response.json({ error: "TMDB doesn't have this title." }, { status: 400 });
    startImport("Alien");
    fireEvent.click(await addButton("Add 1 title"));
    expect(await screen.findByText("TMDB doesn't have this title.")).toBeInTheDocument();

    answerSave = () => Response.json({ entry: {} }, { status: 201 });
    fireEvent.click(await addButton("Add 1 title"));

    expect(await screen.findByText("Added")).toBeInTheDocument();
  });

  it("stops when the session has expired", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "Unauthorized" }, { status: 401 }));
    startImport("Alien");

    expect(await screen.findByRole("alert")).toHaveTextContent("Your session expired");
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it("names the lines to correct before it searches", () => {
    startImport("Title,Type\nAlien,Movei");

    expect(screen.getByRole("alert")).toHaveTextContent("Line 2");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

describe("ImportView with lines it can't read", () => {
  it("says why, and goes on with the others when asked", async () => {
    startImport("Title,Year\nAlien,1979\nThe Thing,c1982");

    expect(screen.getByText(/“c1982” isn't a year/)).toBeInTheDocument();
    expect(sent).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Continue with the other 1 title" }));
    expect(await addButton("Add 1 title")).toBeInTheDocument();
  });

  it("forgets the lines it read when the type changes", () => {
    startImport("Title,Year\nAlien,1979\nThe Thing,c1982");

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "G" });

    expect(screen.queryByRole("button", { name: /^Continue with/ })).not.toBeInTheDocument();
  });
});
