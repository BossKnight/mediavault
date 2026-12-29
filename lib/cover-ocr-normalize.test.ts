import { describe, expect, it } from "vitest";
import {
  extractCoverSearchCandidates,
  type OcrLineInput,
} from "@/lib/cover-ocr-normalize";

describe("extractCoverSearchCandidates", () => {
  describe("book covers", () => {
    it("strips bestseller and novel badges while keeping title and author", () => {
      const raw = [
        "#1 NEW YORK TIMES BESTSELLER",
        "DUNE",
        "FRANK HERBERT",
        "A NOVEL",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "book");

      expect(result.primaryQuery).toBe("DUNE FRANK HERBERT");
      expect(result.secondaryQuery).toBe("FRANK HERBERT");
      expect(result.hints).toEqual({});
      expect(result.rawText).toBe(raw);
    });

    it("extracts book volume hints and strips publisher imprints", () => {
      const raw = [
        "THE FELLOWSHIP OF THE RING",
        "BOOK 1",
        "J.R.R. TOLKIEN",
        "PENGUIN CLASSICS",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "book");

      expect(result.primaryQuery).toBe("THE FELLOWSHIP OF THE RING");
      expect(result.secondaryQuery).toBeNull();
      expect(result.hints.volume).toBe(1);
    });
  });

  describe("movie and TV covers", () => {
    it("strips 4K, Blu-ray, digital copy, Dolby, and edition noise", () => {
      const raw = [
        "4K ULTRA HD + BLU-RAY + DIGITAL COPY",
        "BLADE RUNNER 2049",
        "DOLBY VISION",
        "DIRECTOR'S CUT",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "movie_tv");

      expect(result.primaryQuery).toBe("BLADE RUNNER 2049");
      expect(result.secondaryQuery).toBeNull();
      expect(result.hints).toEqual({});
    });
  });

  describe("video game covers", () => {
    it("extracts PlayStation 5 platform hint and strips ESRB and publisher text", () => {
      const raw = [
        "PLAYSTATION 5",
        "ELDEN RING",
        "MATURE 17+",
        "ESRB",
        "BANDAI NAMCO",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "game");

      expect(result.primaryQuery).toBe("ELDEN RING");
      expect(result.secondaryQuery).toBeNull();
      expect(result.hints.platform).toBe("PS5");
    });

    it("joins multi-line Switch titles and provides a single-line secondary fallback", () => {
      const raw = [
        "NINTENDO SWITCH",
        "THE LEGEND OF ZELDA",
        "TEARS OF THE KINGDOM",
        "EVERYONE 10+",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "game");

      expect(result.primaryQuery).toBe("THE LEGEND OF ZELDA TEARS OF THE KINGDOM");
      expect(result.secondaryQuery).toBe("THE LEGEND OF ZELDA");
      expect(result.hints.platform).toBe("Nintendo Switch");
    });

    it.each(["EVERYONE 10+", "EVERYONE 10", "MATURE 17+", "TEEN"])(
      "leaves nothing of the %s rating behind",
      (rating) => {
        const result = extractCoverSearchCandidates(`OKAMI\n${rating}`, "game");

        expect(result.primaryQuery).toBe("OKAMI");
        expect(result.secondaryQuery).toBeNull();
      },
    );
  });

  describe("manga and comic covers", () => {
    it("extracts manga volume numbers and strips Shonen Jump / Viz Media noise", () => {
      const raw = [
        "CHAINSAW MAN",
        "VOL. 1",
        "SHONEN JUMP",
        "VIZ MEDIA",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "comic");

      expect(result.primaryQuery).toBe("CHAINSAW MAN Vol. 1");
      expect(result.secondaryQuery).toBeNull();
      expect(result.hints.volume).toBe(1);
    });

    it("extracts comic issue numbers and strips publisher and rating badges", () => {
      const raw = [
        "SAGA #54",
        "IMAGE COMICS",
        "MATURE READERS",
      ].join("\n");

      const result = extractCoverSearchCandidates(raw, "comic");

      expect(result.primaryQuery).toBe("SAGA #54");
      expect(result.secondaryQuery).toBeNull();
      expect(result.hints.issue).toBe(54);
    });
  });

  describe("title words that also appear on badges", () => {
    it.each([
      ["ORIGINAL SIN", "book"],
      ["A VINTAGE AFFAIR", "book"],
      ["TEEN TITANS", "game"],
      ["EVERYONE'S GONE TO THE RAPTURE", "game"],
      ["1-2-SWITCH", "game"],
    ] as const)("keeps all of %s", (title, category) => {
      const result = extractCoverSearchCandidates(title, category);

      expect(result.primaryQuery).toBe(title);
      expect(result.hints).toEqual({});
    });

    it.each([
      ["VINTAGE", "STONER", "book"],
      ["ORIGINAL", "ALIEN", "movie_tv"],
      ["ESRB EVERYONE", "OKAMI", "game"],
      ["SWITCH", "OKAMI", "game"],
    ] as const)("drops %s on a line of its own", (badge, title, category) => {
      const result = extractCoverSearchCandidates(`${badge}\n${title}`, category);

      expect(result.primaryQuery).toBe(title);
    });

    it("still reads the platform from a lone SWITCH badge", () => {
      const result = extractCoverSearchCandidates("SWITCH\nOKAMI", "game");

      expect(result.hints.platform).toBe("Nintendo Switch");
    });
  });

  describe("bounding-box height and position scoring", () => {
    it("ranks large upper-cover title text above smaller top/bottom credits", () => {
      const lines: OcrLineInput[] = [
        { text: "A FILM BY SOMEONE", height: 20, yCenter: 0.1 },
        { text: "4K ULTRA HD", height: 18, yCenter: 0.2 },
        { text: "INTERSTELLAR", height: 96, yCenter: 0.42 },
        { text: "DOLBY ATMOS", height: 16, yCenter: 0.78 },
        { text: "PARAMOUNT HOME MEDIA", height: 24, yCenter: 0.9 },
      ];

      const result = extractCoverSearchCandidates(lines, "movie_tv");

      expect(result.primaryQuery).toBe("INTERSTELLAR");
      expect(result.secondaryQuery).toBe("A FILM BY SOMEONE");
    });
  });

  describe("noise-only, empty, and oversized OCR output", () => {
    it("returns an empty query for blank or symbol-only OCR", () => {
      expect(extractCoverSearchCandidates("", "book")).toEqual({
        primaryQuery: "",
        secondaryQuery: null,
        hints: {},
        rawText: "",
      });

      const symbolsOnly = "*** | ©™\nA\n?!\n___";
      const result = extractCoverSearchCandidates(symbolsOnly, "game");

      expect(result.primaryQuery).toBe("");
      expect(result.secondaryQuery).toBeNull();
    });

    it("returns an empty query when every line is stripped as cover noise", () => {
      const noiseOnly = [
        "4K ULTRA HD",
        "BLU-RAY",
        "DOLBY VISION",
        "LIMITED EDITION",
      ].join("\n");

      const result = extractCoverSearchCandidates(noiseOnly, "movie_tv");

      expect(result.primaryQuery).toBe("");
      expect(result.secondaryQuery).toBeNull();
    });

    it("caps extracted queries at 80 characters", () => {
      const longTitle = "THE EXTRAORDINARILY LONG AND UNNECESSARILY VERBOSE CHRONICLES OF ANCIENT MEDIA CATALOGS";
      const result = extractCoverSearchCandidates(longTitle, "book");

      expect(result.primaryQuery.length).toBeLessThanOrEqual(80);
    });
  });
});
