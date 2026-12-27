import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updatePersonPhotos } from "@/lib/person-photos";
import { prisma } from "@/lib/prisma";

const NOW = new Date("2026-06-30T15:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

let photos: Record<string, string | null>;
let asked: string[];

async function addPeople(...people: { imdbId: string; photoPath?: string; checkedAt?: Date }[]) {
  await prisma.person.createMany({ data: people });
  await prisma.mediaItem.create({
    data: {
      source: "TMDB",
      mediaType: "MOVIE",
      externalId: "1",
      title: "Alien",
      credits: {
        create: people.map(({ imdbId }, position) => ({ kind: "CAST", name: imdbId, position, personId: imdbId })),
      },
    },
  });
}
const readPerson = (imdbId: string) => prisma.person.findUnique({ where: { imdbId } });

beforeEach(() => {
  photos = {};
  asked = [];
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
  vi.stubGlobal("fetch", async (input: URL) => {
    const imdbId = input.pathname.split("/").at(-1) ?? "";
    asked.push(imdbId);
    if (imdbId === "nm-broken") return new Response(null, { status: 500 });
    return Response.json({ person_results: imdbId in photos ? [{ profile_path: photos[imdbId] }] : [] });
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("updatePersonPhotos", () => {
  it("saves each person's photo, and asks only once about those without one", async () => {
    photos = { nm1: "/weaver.jpg", nm2: null };
    await addPeople({ imdbId: "nm1" }, { imdbId: "nm2" }, { imdbId: "nm3" });

    expect(await updatePersonPhotos(NOW)).toEqual({ checked: 3, found: 1 });
    expect(await updatePersonPhotos(NOW)).toEqual({ checked: 0, found: 0 });

    expect(await readPerson("nm1")).toMatchObject({ photoPath: "/weaver.jpg", checkedAt: NOW });
    expect(await readPerson("nm2")).toMatchObject({ photoPath: null, checkedAt: NOW });
  });

  it("asks again after a month without a photo, and five months with one", async () => {
    await addPeople(
      { imdbId: "nm-month", checkedAt: daysAgo(31) },
      { imdbId: "nm-recent", checkedAt: daysAgo(29) },
      { imdbId: "nm-photo", photoPath: "/a.jpg", checkedAt: daysAgo(31) },
      { imdbId: "nm-old-photo", photoPath: "/b.jpg", checkedAt: daysAgo(151) },
    );

    await updatePersonPhotos(NOW);

    expect(asked.toSorted()).toEqual(["nm-month", "nm-old-photo"]);
  });

  it("leaves a person due when TMDB fails, and saves the others", async () => {
    photos = { nm1: "/weaver.jpg" };
    await addPeople({ imdbId: "nm-broken" }, { imdbId: "nm1" });

    expect(await updatePersonPhotos(NOW)).toEqual({ checked: 1, found: 1 });

    expect(await readPerson("nm-broken")).toMatchObject({ checkedAt: null });
  });

  it("ignores people no longer in any credits", async () => {
    await prisma.person.create({ data: { imdbId: "nm9" } });

    expect(await updatePersonPhotos(NOW)).toEqual({ checked: 0, found: 0 });
  });
});
