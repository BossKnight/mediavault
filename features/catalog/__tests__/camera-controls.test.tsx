// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CameraControls } from "@/features/catalog/camera-controls";
import { useCameraControls } from "@/features/catalog/use-camera-controls";

function trackWith(capabilities: object) {
  let constraints: MediaTrackConstraints = {};
  const applyConstraints = vi.fn(async (next: MediaTrackConstraints) => {
    constraints = next;
  });
  return { getCapabilities: () => capabilities, getConstraints: () => constraints, applyConstraints };
}

function Controls({ track }: { track: ReturnType<typeof trackWith> }) {
  const controls = useCameraControls();
  return (
    <>
      <button onClick={() => controls.attach(track as unknown as MediaStreamTrack)}>Start</button>
      <CameraControls controls={controls} />
    </>
  );
}

async function press(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("CameraControls", () => {
  it("offers the flashlight and the zoom levels a phone has, and keeps one when setting the other", async () => {
    const track = trackWith({ torch: true, zoom: { min: 1, max: 2.5 }, focusMode: ["manual", "continuous"] });
    render(<Controls track={track} />);

    await press("Start");
    await press("Zoom 2x");
    await press("Flashlight");

    expect(track.applyConstraints).toHaveBeenLastCalledWith({
      advanced: [{ focusMode: "continuous", zoom: 2, torch: true }],
    });
    expect(screen.getByRole("button", { name: "Flashlight" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Zoom 2x" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Zoom 3x" })).not.toBeInTheDocument();
  });

  it("shows nothing for a camera with neither", async () => {
    render(<Controls track={trackWith({})} />);

    await press("Start");

    expect(screen.queryByRole("group", { name: "Camera" })).not.toBeInTheDocument();
  });

  it("leaves the button off when the camera refuses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const track = trackWith({ torch: true });
    track.applyConstraints.mockRejectedValue(new Error("busy"));
    render(<Controls track={track} />);

    await press("Start");
    await press("Flashlight");

    expect(screen.getByRole("button", { name: "Flashlight" })).toHaveAttribute("aria-pressed", "false");
  });
});
