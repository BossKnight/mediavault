// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreditsSection } from "@/features/catalog/credits-section";

function renderCredits(response: Response) {
  vi.stubGlobal("fetch", async () => response);
  return render(<CreditsSection entryId="entry-1" />);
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
    expect(screen.getByRole("region", { name: "Crew" })).toHaveTextContent("Ridley ScottDirector");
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
