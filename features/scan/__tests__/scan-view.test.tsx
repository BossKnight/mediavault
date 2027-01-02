// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScanView } from "@/features/scan/scan-view";
import { SCAN_CHOICE_COOKIE } from "@/lib/scan-choice";
import type { Scan } from "@/types/scan";

const ALIEN = "043396530218";
const HEAT = "085391163428";

const film = (title: string) => ({
  source: "TMDB" as const,
  externalId: title,
  mediaType: "MOVIE" as const,
  title,
  releaseDate: "1979-05-25",
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
});
const scanOf = (code: string, fields: Partial<Scan> = {}): Scan => ({
  id: `scan-${code}`,
  code,
  mediaType: "MOVIE",
  format: null,
  productName: null,
  results: null,
  owned: [],
  ...fields,
});
const found = (code: string, title: string) =>
  scanOf(code, { productName: `${title} [Blu-ray]`, results: [film(title)] });

let sent: string[];
let savedCodes: string[];
let savedAs: { mediaType: string; format: string | null }[];
let answerLookup: (id: string) => Response;
let answerSave: () => Response;
let answerCheck: () => Response;
let codeInView: string | null;
let ownedCopies: string[];
const stopTrack = vi.fn();

async function fetchStub(url: string, init?: RequestInit): Promise<Response> {
  const method = init?.method ?? "GET";
  sent.push(`${method} ${url}`);
  if (url.startsWith("/api/barcode/ownership")) return answerCheck();
  if (url.endsWith("/lookup")) return answerLookup(url.split("/")[3] ?? "");
  if (url === "/api/scans") {
    const { code, mediaType, format } = JSON.parse(String(init?.body)) as Scan;
    savedCodes.push(code);
    savedAs.push({ mediaType, format });
    if (ownedCopies.length > 0) return Response.json({ ownedCopies });
    return Response.json({ scan: scanOf(code), isNew: true }, { status: 201 });
  }
  if (url === "/api/catalog") return answerSave();
  return Response.json({ ok: true });
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  savedCodes = [];
  savedAs = [];
  codeInView = null;
  ownedCopies = [];
  answerLookup = () => Response.json({ error: "Later", retryAfterSeconds: 86400 }, { status: 429 });
  answerSave = () => Response.json({ entry: {} }, { status: 201 });
  stopTrack.mockClear();
  vi.stubGlobal("fetch", fetchStub);
  vi.stubGlobal(
    "BarcodeDetector",
    class {
      detect = async () => (codeInView ? [{ rawValue: codeInView, format: "upc_a" }] : []);
    },
  );
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [{ stop: stopTrack }], getVideoTracks: () => [] }) },
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
});
afterEach(() => {
  document.cookie = `${SCAN_CHOICE_COOKIE}=; max-age=0; path=/`;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ScanView camera", () => {
  it.each([
    ["Books", true],
    ["Manga", true],
    ["Movies", false],
    ["Comics", false],
  ])("offers to read a printed ISBN for %s: %s", async (section, isOffered) => {
    render(<ScanView initialScans={[]} />);
    const typeMenu = screen.getByLabelText("What are you scanning?");
    for (const key of section) fireEvent.keyDown(typeMenu, { key });
    expect(typeMenu).toHaveTextContent(section);

    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));
    await wait(0);

    expect(screen.queryAllByRole("button", { name: "Read a printed ISBN" })).toHaveLength(isOffered ? 1 : 0);
  });

  it("saves each barcode once and keeps scanning", async () => {
    render(<ScanView initialScans={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));

    codeInView = ALIEN;
    await wait(2000);
    codeInView = HEAT;
    await wait(2000);
    codeInView = ALIEN;
    await wait(2000);

    expect(savedCodes).toEqual([ALIEN, HEAT]);
    expect(stopTrack).not.toHaveBeenCalled();
    expect(screen.getByText(`Already scanned ${ALIEN}`)).toBeInTheDocument();
  });

  it("saves a removed barcode again once it has left the camera's view", async () => {
    render(<ScanView initialScans={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));
    codeInView = ALIEN;
    await wait(2000);

    fireEvent.click(screen.getByRole("button", { name: /^Remove/ }));
    await wait(3000);
    expect(savedCodes).toEqual([ALIEN]);

    codeInView = null;
    await wait(2000);
    codeInView = ALIEN;
    await wait(2000);
    expect(savedCodes).toEqual([ALIEN, ALIEN]);
  });

  it("names the copies already in the vault and saves nothing", async () => {
    ownedCopies = ["Alien (DVD)", "Aliens (DVD)"];
    render(<ScanView initialScans={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));

    codeInView = ALIEN;
    await wait(2000);

    expect(savedCodes).toEqual([ALIEN]);
    expect(screen.getByText("You own this")).toBeInTheDocument();
    expect(screen.getByText("Aliens (DVD)")).toBeInTheDocument();
    expect(screen.getByText("Matched by barcode.")).toBeInTheDocument();
    expect(screen.getByText("Nothing scanned yet. Your barcodes will be listed here.")).toBeInTheDocument();
  });

  it("ignores a barcode read in a single frame", async () => {
    render(<ScanView initialScans={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));

    codeInView = ALIEN;
    await wait(100);
    codeInView = null;
    await wait(1000);

    expect(savedCodes).toEqual([]);
  });

  it("offers typing when the camera isn't available", async () => {
    vi.stubGlobal("BarcodeDetector", undefined);
    render(<ScanView initialScans={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));
    await wait(0);
    fireEvent.change(screen.getByLabelText("Or type the number"), { target: { value: "0-43396-53021-8" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await wait(0);

    expect(screen.getByRole("alert")).toHaveTextContent("The camera isn't available here");
    expect(savedCodes).toEqual([ALIEN]);
  });
});

describe("ScanView on the next visit", () => {
  function pickType(section: string) {
    const typeMenu = screen.getByLabelText("What are you scanning?");
    for (const key of section) fireEvent.keyDown(typeMenu, { key });
  }
  async function saveTyped(code: string) {
    fireEvent.change(screen.getByLabelText("Or type the number"), { target: { value: code } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await wait(0);
  }

  it("still has the type and format picked last, says so, and saves with them", async () => {
    const { unmount } = render(<ScanView initialScans={[]} />);
    pickType("TV");
    fireEvent.click(screen.getByRole("button", { name: "DVD" }));
    expect(screen.queryByText(/from last time/)).not.toBeInTheDocument();
    unmount();

    render(<ScanView initialScans={[]} />);
    await saveTyped(ALIEN);

    expect(screen.getByText("DVD is from last time.")).toBeInTheDocument();
    expect(savedAs).toEqual([{ mediaType: "TV", format: "DVD" }]);
  });

  it("keeps a typed platform with unusual characters", () => {
    const { unmount } = render(<ScanView initialScans={[]} />);
    pickType("Games");
    fireEvent.change(screen.getByLabelText("Other platform"), { target: { value: "Lynx; 50% é" } });
    unmount();

    render(<ScanView initialScans={[]} />);

    expect(screen.getByRole("button", { name: "Lynx; 50% é", pressed: true })).toBeInTheDocument();
  });

  it("uses a book's format for this visit only", async () => {
    const { unmount } = render(<ScanView initialScans={[]} />);
    pickType("Books");
    fireEvent.click(screen.getByRole("button", { name: "Hardcover" }));
    await saveTyped("9780553286281");
    unmount();

    render(<ScanView initialScans={[]} />);
    await saveTyped("9780261103573");

    expect(savedAs).toEqual([
      { mediaType: "BOOK", format: "Hardcover" },
      { mediaType: "BOOK", format: null },
    ]);
  });

  it("forgets a format that was turned off, and the note goes once one is picked", () => {
    const { unmount } = render(<ScanView initialScans={[]} savedChoice="MOVIE:DVD" />);
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));
    expect(screen.queryByText(/from last time/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));
    unmount();

    render(<ScanView initialScans={[]} savedChoice="MOVIE:DVD" />);

    expect(screen.queryByRole("button", { pressed: true, name: /DVD|Blu-Ray/ })).not.toBeInTheDocument();
  });
});

describe("ScanView lookups", () => {
  it("says when a title is in the vault, and that only the title matched", () => {
    const owned = [{ source: "TMDB" as const, externalId: "Alien", copies: ["DVD"] }];
    render(<ScanView initialScans={[{ ...found(ALIEN, "Alien"), owned }]} />);

    expect(
      screen.getByText("You have this title: DVD. Matched by title, so it may be a different copy."),
    ).toBeInTheDocument();
  });

  it("asks before saving the ISBN of a book that was added by title", () => {
    const printing = { ...film("Dracula"), source: "OPENLIBRARY" as const, mediaType: "BOOK" as const };
    const results = [{ ...printing, externalId: "OL1W", ownedEntryId: "entry-1" }, printing];

    render(<ScanView initialScans={[scanOf("9781435159570", { mediaType: "BOOK", results })]} />);

    expect(screen.getByText("You added this book by title. If it’s the same book, the ISBN is saved to your copy.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Dracula" })).toBeInTheDocument();
  });

  it("finds waiting titles one after another, then adds them and clears the scans", async () => {
    answerLookup = (id) =>
      Response.json({ scan: id.endsWith(ALIEN) ? found(ALIEN, "Alien") : found(HEAT, "Heat") });
    render(<ScanView initialScans={[scanOf(ALIEN), scanOf(HEAT)]} />);
    await wait(100);

    fireEvent.click(screen.getByRole("button", { name: "Add 2 titles" }));
    await wait(100);

    expect(sent.filter((request) => request === "POST /api/catalog")).toHaveLength(2);
    expect(sent).toContain(`DELETE /api/scans/scan-${ALIEN}`);
    expect(screen.getByText("All done")).toBeInTheDocument();
  });

  it("keeps the scan of a title that couldn't be saved, to add again", async () => {
    answerSave = () => Response.json({ error: "Try again later" }, { status: 500 });
    render(<ScanView initialScans={[found(ALIEN, "Alien")]} />);

    fireEvent.click(screen.getByRole("button", { name: "Add 1 title" }));
    await wait(100);
    expect(sent).toEqual(["POST /api/catalog"]);
    expect(screen.getByRole("button", { name: "Add 1 title" })).toBeEnabled();

    answerSave = () => Response.json({ entry: {} }, { status: 201 });
    fireEvent.click(screen.getByRole("button", { name: "Add 1 title" }));
    await wait(100);
    expect(sent).toContain(`DELETE /api/scans/scan-${ALIEN}`);
  });

  it("keeps every scan when the connection drops while adding", async () => {
    answerSave = () => {
      throw new TypeError("Failed to fetch");
    };
    render(<ScanView initialScans={[found(ALIEN, "Alien"), found(HEAT, "Heat")]} />);

    fireEvent.click(screen.getByRole("button", { name: "Add 2 titles" }));
    await wait(100);

    expect(screen.getByText("The connection dropped. Check it, then continue.")).toBeInTheDocument();
    expect(sent.filter((request) => request.startsWith("DELETE"))).toEqual([]);
    expect(screen.getByRole("button", { name: "Add 2 titles" })).toBeEnabled();
  });

  it("carries on by itself after a short pause", async () => {
    answerLookup = () => Response.json({ error: "Slow down", retryAfterSeconds: 30 }, { status: 429 });
    render(<ScanView initialScans={[scanOf(ALIEN)]} />);
    await wait(100);
    answerLookup = () => Response.json({ scan: found(ALIEN, "Alien") });

    await wait(29_000);
    expect(screen.getByText("1 waiting to be looked up")).toBeInTheDocument();
    await wait(2000);

    expect(screen.getByText("1 ready to add")).toBeInTheDocument();
  });

  it("says when today's lookups are used up, and still looks up books", async () => {
    const book = scanOf("9780261103573", { mediaType: "BOOK" });
    const usedUp = answerLookup;
    answerLookup = (id) =>
      id === book.id ? Response.json({ scan: { ...book, results: [film("The Hobbit")] } }) : usedUp(id);
    render(<ScanView initialScans={[scanOf(ALIEN), scanOf(HEAT), book]} />);

    await wait(5000);

    expect(screen.getByText(/open this page tomorrow/)).toBeInTheDocument();
    expect(screen.getByText("The Hobbit")).toBeInTheDocument();
    expect(sent).not.toContain(`POST /api/scans/scan-${HEAT}/lookup`);
  });

  it("stops when the connection drops, until the user tries again", async () => {
    answerLookup = () => {
      throw new TypeError("Failed to fetch");
    };
    render(<ScanView initialScans={[scanOf(ALIEN), scanOf(HEAT)]} />);
    await wait(1000);
    expect(screen.getByRole("alert")).toHaveTextContent("The connection dropped");
    expect(sent).toHaveLength(1);

    answerLookup = (id) => Response.json({ scan: id.endsWith(ALIEN) ? found(ALIEN, "Alien") : found(HEAT, "Heat") });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await wait(100);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("holds a barcode nobody knows for the user to name or remove", async () => {
    render(<ScanView initialScans={[scanOf(ALIEN, { results: [] })]} />);

    fireEvent.click(screen.getByRole("button", { name: `Remove ${ALIEN}` }));
    await wait(0);

    expect(sent).toEqual([`DELETE /api/scans/scan-${ALIEN}`]);
    expect(screen.getByText(/Nothing scanned yet/)).toBeInTheDocument();
  });
});

describe("ScanView books", () => {
  const book = { ...film("Nemesis"), source: "OPENLIBRARY" as const, mediaType: "BOOK" as const };

  it("asks to confirm a title worked out from an older paperback's barcode, but not one from an ISBN", () => {
    const fields = { mediaType: "BOOK" as const, results: [book] };
    render(<ScanView initialScans={[scanOf("07678300595228628", fields), scanOf("9780553286281", fields)]} />);

    expect(screen.getByText("1 to check, 1 ready to add")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Use Nemesis" })).toHaveLength(1);
  });
});

describe("ScanView games", () => {
  it("asks to confirm the version made for the scanned platform, rather than adding the plain game", () => {
    const game = (title: string) => ({
      ...film(title),
      source: "IGDB" as const,
      mediaType: "GAME" as const,
      availablePlatforms: ["Wii U"],
    });
    const results = [game("Minecraft: Wii U Edition"), game("Minecraft")];
    render(<ScanView initialScans={[scanOf(HEAT, { mediaType: "GAME", productName: "Minecraft - Wii U", results })]} />);

    expect(screen.getByRole("button", { name: "Use Minecraft: Wii U Edition" })).toBeInTheDocument();
  });
});

describe("ScanView manga without a volume", () => {
  const initialD = { ...film("Initial D"), source: "VERSEDB" as const, mediaType: "MANGA" as const };

  it("asks which volume it is before it can be added", () => {
    render(<ScanView initialScans={[scanOf("9781931514989", { mediaType: "MANGA", results: [initialD] })]} />);
    expect(screen.getByText("1 to check")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Which volume is it?"), { target: { value: "one" } });
    fireEvent.click(screen.getByRole("button", { name: "Use Initial D" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type a volume number");

    fireEvent.change(screen.getByLabelText("Which volume is it?"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Use Initial D" }));
    expect(screen.getByText("1 ready to add")).toBeInTheDocument();
  });
});

describe("ScanView checking what's owned", () => {
  const alien = { verdict: "owned", scanned: "Alien (1979)", titles: [{ title: "Alien (1979)", copies: ["DVD", "4K UHD"] }], wanted: [] };
  async function startChecking() {
    render(<ScanView initialScans={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Do I own it?" }));
    fireEvent.click(screen.getByRole("button", { name: "Start camera" }));
    codeInView = ALIEN;
    await wait(2000);
  }
  const checks = () => sent.filter((request) => request.includes("/api/barcode/ownership"));

  it("names the formats owned, asks once and saves nothing", async () => {
    answerCheck = () => Response.json(alien);

    await startChecking();

    expect(screen.getByText("You own this")).toBeInTheDocument();
    expect(screen.getByText("DVD, 4K UHD")).toBeInTheDocument();
    expect(checks()).toEqual([`GET /api/barcode/ownership?code=${ALIEN}&type=MOVIE`]);
    expect(savedCodes).toEqual([]);
  });

  it("doesn't look up a barcode again when the camera returns to it", async () => {
    answerCheck = () => Response.json(alien);
    await startChecking();

    codeInView = HEAT;
    await wait(2000);
    codeInView = ALIEN;
    await wait(2000);

    expect(checks()).toHaveLength(2);
  });

  it.each([
    [{ verdict: "missing", scanned: "Alien (1979)", titles: [], wanted: ["Alien"] }, "Not in your vault", "On your wishlist: Alien"],
    [{ ...alien, verdict: "part", missingPart: "Volume 4" }, "You don’t have volume 4", "Alien (1979)"],
    [{ ...alien, verdict: "maybe", scanned: "Alien" }, "You may own this", "You scanned Alien. Check that it’s the same one."],
    [{ verdict: "unknown", scanned: null, titles: [], wanted: [] }, "Barcode not recognized", "Search your vault by title instead."],
  ])("answers %o", async (answer, heading, detail) => {
    answerCheck = () => Response.json(answer);

    await startChecking();

    expect(screen.getByText(heading)).toBeInTheDocument();
    expect(screen.getByText(detail)).toBeInTheDocument();
  });

  it("waits for Try again after a failure", async () => {
    answerCheck = () => Response.json({ error: "Run out for today." }, { status: 429 });
    await startChecking();
    expect(screen.getByText("Run out for today.")).toBeInTheDocument();
    expect(checks()).toHaveLength(1);

    answerCheck = () => Response.json(alien);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await wait(0);

    expect(screen.getByText("You own this")).toBeInTheDocument();
  });

  it("asks for an incomplete number to be corrected, without offering to check it again", async () => {
    answerCheck = () => Response.json({ error: "That isn't a complete barcode. Check the digits." }, { status: 400 });
    render(<ScanView initialScans={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Do I own it?" }));
    const field = screen.getByLabelText("Or type the number");
    fireEvent.change(field, { target: { value: "12345" } });
    const submit = screen.getByRole("button", { name: "Check" });
    submit.focus();

    fireEvent.click(submit);
    await wait(0);

    expect(screen.getByText("That isn't a complete barcode. Check the digits.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(field).toHaveFocus();
    expect(field).toHaveValue("12345");
  });
});
