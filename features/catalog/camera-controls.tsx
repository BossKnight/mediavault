import { ToggleChip } from "@/components/ui/toggle-chip";
import type { useCameraControls } from "@/features/catalog/use-camera-controls";

/** Flashlight and zoom buttons, for the cameras that have them. */
export function CameraControls({ controls }: { controls: ReturnType<typeof useCameraControls> }) {
  const { hasFlashlight, isFlashlightOn, toggleFlashlight, zoomLevels, zoom, zoomTo } = controls;
  if (!hasFlashlight && zoomLevels.length === 0) return null;

  return (
    <div role="group" aria-label="Camera" className="flex flex-wrap items-center gap-2">
      {hasFlashlight && (
        <ToggleChip pressed={isFlashlightOn} onClick={() => void toggleFlashlight()}>
          Flashlight
        </ToggleChip>
      )}
      {zoomLevels.map((level) => (
        <ToggleChip key={level} pressed={zoom === level} aria-label={`Zoom ${level}x`} onClick={() => void zoomTo(level)}>
          {level}x
        </ToggleChip>
      ))}
    </div>
  );
}
