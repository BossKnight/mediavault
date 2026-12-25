import { type ChangeEvent, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Camera } from "@/components/ui/icons";
import { useMediaQuery } from "@/lib/use-media-query";

// Computers ignore `capture` and would open the same file picker twice over.
const HAS_CAMERA_APP_QUERY = "(pointer: coarse)";

interface AddPhotoButtonsProps {
  disabled: boolean;
  onPicked: (file: File) => void;
}

/** Takes a photo with the phone's camera, or picks a picture that's already there. */
export function AddPhotoButtons({ disabled, onPicked }: AddPhotoButtonsProps) {
  const hasCameraApp = useMediaQuery(HAS_CAMERA_APP_QUERY);
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handlePicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so picking the same file again still counts as a change.
    event.target.value = "";
    if (file) onPicked(file);
  }

  const inputProps = { type: "file", accept: "image/*", hidden: true, onChange: handlePicked };

  return (
    <div className="flex flex-wrap gap-2">
      {hasCameraApp && (
        <Button variant="secondary" size="sm" disabled={disabled} onClick={() => cameraRef.current?.click()}>
          <Camera className="h-4 w-4" />
          Take photo
        </Button>
      )}
      <Button variant="secondary" size="sm" disabled={disabled} onClick={() => fileRef.current?.click()}>
        Upload image
      </Button>
      <input ref={cameraRef} capture="environment" aria-label="Take photo" {...inputProps} />
      <input ref={fileRef} aria-label="Upload image" {...inputProps} />
    </div>
  );
}
