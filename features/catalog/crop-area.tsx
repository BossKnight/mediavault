import { type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useEffect, useRef } from "react";
import { CORNERS, moveBox, moveCorner, type Corner, type CropBox } from "@/lib/crop-box";
import { cn } from "@/lib/utils";

const KEY_STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const STEP = 0.01;
const LARGE_STEP = 0.05;

const CORNER_CLASSES: Record<Corner, string> = {
  "top-left": "left-0 top-0 cursor-nwse-resize [&>span]:left-0 [&>span]:top-0 [&>span]:border-l-4 [&>span]:border-t-4",
  "top-right": "right-0 top-0 cursor-nesw-resize [&>span]:right-0 [&>span]:top-0 [&>span]:border-r-4 [&>span]:border-t-4",
  "bottom-left":
    "bottom-0 left-0 cursor-nesw-resize [&>span]:bottom-0 [&>span]:left-0 [&>span]:border-b-4 [&>span]:border-l-4",
  "bottom-right":
    "bottom-0 right-0 cursor-nwse-resize [&>span]:bottom-0 [&>span]:right-0 [&>span]:border-b-4 [&>span]:border-r-4",
};

interface CropAreaProps {
  picture: HTMLCanvasElement;
  box: CropBox;
  onChange: (box: CropBox) => void;
}

/** A picture with a box over it to move and resize, by touch, mouse or arrow keys. */
export function CropArea({ picture, box, onChange }: CropAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    canvasRef.current?.getContext("2d")?.drawImage(picture, 0, 0);
  }, [picture]);

  return (
    <div ref={areaRef} className="relative mx-auto w-fit select-none overflow-hidden">
      <canvas
        ref={canvasRef}
        width={picture.width}
        height={picture.height}
        className="block max-h-[55vh] max-w-full"
      />
      <div
        className="absolute border border-white shadow-[0_0_0_9999px_rgb(0_0_0/0.6)]"
        style={{
          left: `${box.left * 100}%`,
          top: `${box.top * 100}%`,
          width: `${(box.right - box.left) * 100}%`,
          height: `${(box.bottom - box.top) * 100}%`,
        }}
      >
        <CropHandle
          label="Move the crop area with the arrow keys"
          className="inset-0 cursor-move"
          areaRef={areaRef}
          box={box}
          adjust={moveBox}
          onChange={onChange}
        />
        {CORNERS.map((corner) => (
          <CropHandle
            key={corner}
            label={`Move the ${corner.replace("-", " ")} corner with the arrow keys`}
            className={cn("h-10 max-h-[50%] w-10 max-w-[50%]", CORNER_CLASSES[corner])}
            areaRef={areaRef}
            box={box}
            adjust={(start, deltaX, deltaY) => moveCorner(start, corner, deltaX, deltaY)}
            onChange={onChange}
          >
            <span className="absolute h-5 w-5 border-white" />
          </CropHandle>
        ))}
      </div>
    </div>
  );
}

interface CropHandleProps {
  label: string;
  className: string;
  // The whole picture, which drags are measured against.
  areaRef: RefObject<HTMLDivElement | null>;
  box: CropBox;
  adjust: (box: CropBox, deltaX: number, deltaY: number) => CropBox;
  onChange: (box: CropBox) => void;
  children?: ReactNode;
}

function CropHandle({ label, className, areaRef, box, adjust, onChange, children }: CropHandleProps) {
  const drag = useRef<{ x: number; y: number; box: CropBox } | null>(null);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    // Keeps the drag going when the finger slides off the handle.
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, box };
  }

  function continueDrag(event: PointerEvent) {
    const area = areaRef.current?.getBoundingClientRect();
    if (!drag.current || !area) return;
    // Measured from where the drag began, so a box held at an edge stays in step with the finger.
    const { x, y, box: startBox } = drag.current;
    onChange(adjust(startBox, (event.clientX - x) / area.width, (event.clientY - y) / area.height));
  }

  function endDrag() {
    drag.current = null;
  }

  function moveWithKeys(event: KeyboardEvent) {
    const direction = KEY_STEPS[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? LARGE_STEP : STEP;
    onChange(adjust(box, direction[0] * step, direction[1] * step));
  }

  return (
    <button
      type="button"
      aria-label={label}
      className={cn("focus-ring absolute touch-none", className)}
      onPointerDown={startDrag}
      onPointerMove={continueDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={moveWithKeys}
    >
      {children}
    </button>
  );
}
