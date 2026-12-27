"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ErrorMessage } from "@/components/ui/error-message";
import { Refresh } from "@/components/ui/icons";
import { CropArea } from "@/features/catalog/crop-area";
import { cropPicture, openPicture, rotatePicture } from "@/features/catalog/photo-canvas";
import { startingBox, type CropBox } from "@/lib/crop-box";

interface PhotoCropDialogProps {
  file: File;
  // The width over height to start from. Any shape can be cropped.
  shape: number;
  onCropped: (jpeg: Blob) => void;
  onClose: () => void;
}

interface CropState {
  picture: HTMLCanvasElement;
  box: CropBox;
}

/** Crops a photo the user just took or chose, before it joins the entry. */
export function PhotoCropDialog({ file, shape, onCropped, onClose }: PhotoCropDialogProps) {
  const [crop, setCrop] = useState<CropState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let closed = false;
    async function open() {
      try {
        const picture = await openPicture(file);
        if (!closed) setCrop({ picture, box: startingBox(picture.width, picture.height, shape) });
      } catch {
        if (!closed) setError("This file can't be opened. Choose a JPEG, PNG or WebP picture.");
      }
    }
    void open();
    return () => {
      closed = true;
    };
  }, [file, shape]);

  function rotate({ picture }: CropState) {
    const rotated = rotatePicture(picture);
    setCrop({ picture: rotated, box: startingBox(rotated.width, rotated.height, shape) });
  }

  async function save({ picture, box }: CropState) {
    setSaving(true);
    try {
      onCropped(await cropPicture(picture, box));
    } catch {
      setSaving(false);
      setError("The photo couldn't be cropped. Try again.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Crop photo"
        description="Drag the corners to fit the cover."
        className="p-4 sm:p-6"
        // A press just outside the dialog would otherwise close it and lose the crop.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <div className="flex flex-col gap-4">
          {error && <ErrorMessage message={error} />}
          {!crop && !error && <p className="text-sm text-muted-foreground">Opening photo...</p>}
          {crop && (
            <CropArea picture={crop.picture} box={crop.box} onChange={(box) => setCrop({ ...crop, box })} />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {crop && (
              <Button variant="secondary" onClick={() => rotate(crop)} disabled={saving} className="mr-auto">
                <Refresh className="h-4 w-4" />
                Rotate
              </Button>
            )}
            <Button variant="ghost" onClick={onClose} disabled={saving} className="ml-auto">
              Cancel
            </Button>
            {crop && (
              <Button onClick={() => save(crop)} disabled={saving}>
                {saving ? "Cropping..." : "Use photo"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
