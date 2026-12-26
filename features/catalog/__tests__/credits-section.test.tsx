// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreditsSection } from "@/features/catalog/credits-section";
import type { MediaType } from "@/types/media";

function renderCredits(response: Response, mediaType: MediaType = "MOVIE") {
  vi.stubGlobal("fetch", async () => response);
  return render(<CreditsSection entryId="entry-1" mediaType={mediaType} />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CreditsSection", () => {
  it("lists the cast with their characters and the crew with their jobs", async () => {
    const credits = {
      cast: [{ name: "Sigourney Weaver", role: "Ripley" }],
      crew: [{ name: "Ridley Scott", role: "Director" }],
    };

    renderCredits(Response.json({ credits }));

    expect(await screen.findByRole("region", { name: "Cast" })).toHaveTextContent("Sigourney WeaverRipley");
    expect(screen.getByRole("region", { name: "Crew" })).toHaveTextContent("DirectorRidley Scott");
  });

  it("lists people who share a job together", async () => {
    const crew = [
      { name: "Robert Zemeckis", role: "Director, Writer" },
      { name: "Bob Gale", role: "Writer" },
    ];

    renderCredits(Response.json({ credits: { cast: [], crew } }));

    const table = await screen.findByRole("region", { name: "Crew" });
    expect(table).toHaveTextContent("DirectorRobert ZemeckisWritersRobert Zemeckis, Bob Gale");
  });

  it("calls a comic's credits its creators", async () => {
    const credits = { cast: [], crew: [{ name: "Todd McFarlane", role: "Penciller, Inker" }] };

    renderCredits(Response.json({ credits }), "COMIC");

    expect(await screen.findByRole("region", { name: "Creators" })).toHaveTextContent("PencillerTodd McFarlaneInkerTodd McFarlane");
  });

  it("names a comic's author when nobody is credited with a job", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ credits: { cast: [], crew: [] } }));

    render(<CreditsSection entryId="entry-1" mediaType="COMIC" author="Matt Dinniman" />);

    expect(await screen.findByRole("region", { name: "Creators" })).toHaveTextContent("AuthorMatt Dinniman");
  });

  it("shows nothing for a title without credits", async () => {
    const { container } = renderCredits(Response.json({ credits: { cast: [], crew: [] } }));

    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("reports credits that fail to load", async () => {
    renderCredits(new Response(null, { status: 500 }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the cast and crew.");
  });
});
