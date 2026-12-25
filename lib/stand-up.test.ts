import { describe, expect, it } from "vitest";
import { standUpComic, type FilmedShow } from "@/lib/stand-up";

const show = (title: string, fields: Partial<FilmedShow> = {}): FilmedShow => ({
  externalId: title,
  title,
  genres: ["Comedy"],
  seriesName: "",
  credits: [{ name: "Eddie Izzard", role: "Self" }],
  ...fields,
});
const cast = (name: string, role: string | null, ...others: string[]) => [
  { name, role },
  ...others.map((other) => ({ name: other, role: "Self" })),
];

describe("standUpComic", () => {
  it.each([
    ["Eddie Izzard: Circle", {}, "Eddie Izzard"],
    [
      "Sold Out: A Threevening with Kevin Smith",
      { genres: ["Comedy", "Documentary"], credits: cast("Kevin Smith", "Self", "Jason Mewes") },
      "Kevin Smith",
    ],
    [
      "George Carlin: Playin' with Your Head",
      { genres: ["Documentary", "Comedy", "TV Movie"], credits: cast("George Carlin", "Self - Mike Holder", "Vic Tayback") },
      "George Carlin",
    ],
    ["Dress to Kill", {}, "Eddie Izzard"],
  ])("finds the comic of %j", (title, fields, comic) => {
    expect(standUpComic(show(title, fields))).toBe(comic);
  });

  it.each([
    ["Larry the Cable Guy: Health Inspector", { credits: cast("Larry the Cable Guy", "Larry") }],
    ["Clerks", { credits: cast("Brian O'Halloran", "Dante Hicks", "Kevin Smith") }],
    ["Jay and Silent Bob Get Old", { credits: cast("Kevin Smith", "Self", "Jason Mewes") }],
    ["Steve-O: Out on Bail", { genres: ["Action", "Comedy"], credits: cast("Steve-O", "Self", "Bam Margera") }],
    ["The Steve-O Video Vol. 2", { credits: cast("Steve-O", "Self", "Bam Margera") }],
    ["Bam Margera Presents: Where Is Santa?", { credits: cast("Bam Margera", "Self", "Brandon Novak") }],
    ["Korn: Deuce", { genres: ["Music", "Documentary"], credits: cast("Korn", "Self") }],
    ["Remembering George Carlin", { credits: cast("George Carlin", "Self (archive footage)", "Jon Stewart") }],
    ["No cast yet", { credits: [] }],
  ])("doesn't count %j as stand-up", (title, fields) => {
    expect(standUpComic(show(title, fields))).toBeNull();
  });
});
