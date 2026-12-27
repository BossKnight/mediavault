import { describe, expect, it } from "vitest";
import { buildCredits, parsePrincipal } from "@/lib/imdb/credits";

const row = (...columns: string[]) => ["tt1", ...columns];

describe("parsePrincipal", () => {
  it("reads an actor's characters", () => {
    const principal = parsePrincipal(row("2", "nm1", "actress", "\\N", '["Ripley","Ellen \\"El\\" Ripley"]'));

    expect(principal).toEqual({
      imdbId: "tt1",
      personId: "nm1",
      kind: "CAST",
      role: 'Ripley, Ellen "El" Ripley',
      position: 2,
    });
  });

  it("keeps an actor with no character or an unreadable one", () => {
    expect(parsePrincipal(row("1", "nm1", "actor", "\\N", "\\N"))).toMatchObject({ kind: "CAST", role: null });
    expect(parsePrincipal(row("1", "nm1", "actor", "\\N", '["Ripl'))).toMatchObject({ kind: "CAST", role: null });
  });

  it("names crew jobs, and a show's creator", () => {
    expect(parsePrincipal(row("1", "nm1", "director", "\\N", "\\N"))).toMatchObject({ kind: "CREW", role: "Director" });
    expect(parsePrincipal(row("1", "nm1", "writer", "created by", "\\N"))).toMatchObject({ role: "Creator" });
  });

  it.each(["editor", "archive_footage", "casting_director"])("leaves out %s", (category) => {
    expect(parsePrincipal(row("1", "nm1", category, "\\N", "\\N"))).toBeNull();
  });

  it("skips a row with missing columns", () => {
    expect(parsePrincipal(["tt1", "1"])).toBeNull();
  });
});

describe("buildCredits", () => {
  const principal = (personId: string, kind: "CAST" | "CREW", role: string, position: number) => ({
    imdbId: "tt1",
    personId,
    kind,
    role,
    position,
  });

  it("joins one person's jobs into a credit, in billing order", () => {
    const credits = buildCredits(
      [principal("nm2", "CREW", "Writer", 3), principal("nm1", "CAST", "Rocky", 1), principal("nm2", "CREW", "Director", 2)],
      new Map([
        ["nm1", "Actor"],
        ["nm2", "Filmmaker"],
      ]),
    );

    expect(credits).toEqual([
      { personId: "nm1", kind: "CAST", name: "Actor", role: "Rocky", position: 1 },
      { personId: "nm2", kind: "CREW", name: "Filmmaker", role: "Director, Writer", position: 2 },
    ]);
  });

  it("keeps acting and crew work apart, and drops people without a name", () => {
    const credits = buildCredits(
      [principal("nm1", "CAST", "Rocky", 1), principal("nm1", "CREW", "Writer", 2), principal("nm9", "CREW", "Producer", 3)],
      new Map([["nm1", "Sylvester"]]),
    );

    expect(credits.map(({ kind, name }) => [kind, name])).toEqual([
      ["CAST", "Sylvester"],
      ["CREW", "Sylvester"],
    ]);
  });
});
