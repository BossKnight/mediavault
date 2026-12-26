import { describe, expect, it } from "vitest";
import { CREW_ROLES, groupByRole } from "@/lib/creator-roles";

describe("groupByRole", () => {
  it("lists everyone who shares a job together, and repeats someone with several jobs", () => {
    const crew = [
      { name: "Robert Zemeckis", role: "Director, Writer" },
      { name: "Bob Gale", role: "Writer, Producer" },
      { name: "Neil Canton", role: "Producer" },
    ];

    const rows = groupByRole(crew, CREW_ROLES);

    expect(rows).toEqual([
      { role: "Director", names: ["Robert Zemeckis"] },
      { role: "Writer", names: ["Robert Zemeckis", "Bob Gale"] },
      { role: "Producer", names: ["Bob Gale", "Neil Canton"] },
    ]);
  });

  it("follows the credit order, with jobs it doesn't know last", () => {
    const crew = [
      { name: "A", role: "Editor" },
      { name: "B", role: "Composer" },
      { name: "C", role: "Creator" },
    ];

    const rows = groupByRole(crew, CREW_ROLES);

    expect(rows.map(({ role }) => role)).toEqual(["Creator", "Composer", "Editor"]);
  });

  it("gives a photo only to a job one person did", () => {
    const crew = [
      { name: "Robert Zemeckis", role: "Director, Writer", photoUrl: "/z.jpg" },
      { name: "Bob Gale", role: "Writer", photoUrl: "/g.jpg" },
    ];

    expect(groupByRole(crew, CREW_ROLES)).toEqual([
      { role: "Director", names: ["Robert Zemeckis"], photoUrl: "/z.jpg" },
      { role: "Writer", names: ["Robert Zemeckis", "Bob Gale"] },
    ]);
  });

  it("leaves out people without a job", () => {
    expect(groupByRole([{ name: "A", role: null }], CREW_ROLES)).toEqual([]);
  });
});
