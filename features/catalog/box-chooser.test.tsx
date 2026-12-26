// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryEditDialog } from "@/features/catalog/entry-edit-dialog";

const fetchMock = vi.fn<typeof fetch>();
const front = { id: "front", platform: "PS2", url: "https://images.launchbox-app.com/front.jpg", shape: 0.71 };
const choices = [
  {
    platform: "PS2",
    boxes: [
      { ...front, region: "North America", isShown: true },
      { ...front, id: "europe", url: "https://images.launchbox-app.com/europe.jpg", region: "Europe", isShown: false },
    ],
  },
];

function openChooser() {
  const entry = makeEntry("GAME", { boxes: [front], coverUrlOverride: "https://example.com/mine.jpg" });
  const onSaved = vi.fn();
  render(<EntryEditDialog entry={entry} onSaved={onSaved} onDeleted={vi.fn()} onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole("tab", { name: "Cover" }));
  fireEvent.click(screen.getByRole("button", { name: "Choose box" }));
  return onSaved;
}

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValueOnce(Response.json({ choices }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe("BoxChooser", () => {
  it("saves the box picked, in place of the user's own cover", async () => {
    const onSaved = openChooser();
    expect(await screen.findByRole("radio", { name: "North America" })).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: "Europe" }));
    expect(screen.getByRole("radio", { name: "Europe" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Box (cover)" })).toBeChecked();
    fetchMock.mockResolvedValueOnce(Response.json({ entry: makeEntry("GAME") }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const saved = JSON.parse(String(fetchMock.mock.lastCall![1]!.body));
    expect(saved).toMatchObject({ chosenBoxIds: ["europe"], coverUrlOverride: null });
  });

  it("offers another try when the boxes can't load", async () => {
    fetchMock.mockReset().mockResolvedValueOnce(Response.json({}, { status: 500 }));
    openChooser();

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the boxes.");
    fetchMock.mockResolvedValueOnce(Response.json({ choices }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("radio", { name: "Europe" })).toBeInTheDocument();
  });

  it("says so when there are none", async () => {
    fetchMock.mockReset().mockResolvedValueOnce(Response.json({ choices: [] }));
    openChooser();

    expect(await screen.findByText(/No boxes found for this game yet/)).toBeInTheDocument();
  });
});
