import { describe, expect, it } from "vitest";
import { hideTallShapes } from "@/features/catalog/hide-tall-shapes";

const WIDTH = 120;
const HEIGHT = 80;
const PAPER = 200;
const INK = 30;

function drawPicture(shapes: { x: number; y: number; width: number; height: number }[]) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(PAPER);
  for (const shape of shapes) {
    for (let y = shape.y; y < shape.y + shape.height; y++) {
      data.fill(INK, (y * WIDTH + shape.x) * 4, (y * WIDTH + shape.x + shape.width) * 4);
    }
  }
  return { data, width: WIDTH, height: HEIGHT };
}
const brightnessAt = ({ data }: { data: Uint8ClampedArray }, x: number, y: number) => data[(y * WIDTH + x) * 4];

describe("hideTallShapes", () => {
  it("paints over a barcode's bar and keeps the letter above it", () => {
    const picture = drawPicture([
      { x: 40, y: 10, width: 3, height: 8 },
      { x: 40, y: 25, width: 3, height: 40 },
    ]);

    hideTallShapes(picture);

    expect(brightnessAt(picture, 41, 14)).toBeLessThan(80);
    expect(brightnessAt(picture, 41, 45)).toBe(255);
  });

  it("paints over a box and keeps the letter inside it", () => {
    const picture = drawPicture([
      { x: 20, y: 10, width: 80, height: 2 },
      { x: 20, y: 68, width: 80, height: 2 },
      { x: 20, y: 10, width: 2, height: 60 },
      { x: 98, y: 10, width: 2, height: 60 },
      { x: 60, y: 36, width: 3, height: 8 },
    ]);

    hideTallShapes(picture);

    expect(brightnessAt(picture, 21, 40)).toBe(255);
    expect(brightnessAt(picture, 61, 40)).toBeLessThan(80);
  });

  it.each([
    ["blank paper", PAPER],
    ["a covered lens", 0],
  ])("handles %s", (_case, brightness) => {
    const picture = { data: new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(brightness), width: WIDTH, height: HEIGHT };

    expect(() => hideTallShapes(picture)).not.toThrow();
  });
});
