// The tallest a letter or digit is likely to be, as a share of the picture's height.
const TALLEST_LETTER = 1 / 8;
// A pixel is dark when it's this much darker than the average around it.
const DARK_RATIO = 0.88;
const AVERAGE_RADIUS = 24;
// Paper is a little brighter than its average, which the print on it darkens.
const PAPER_RATIO = 0.95;
// Bars fade into the paper, so a little around each one is hidden too.
const EDGE = 2;

type Picture = Pick<ImageData, "data" | "width" | "height">;

const WHITE = 255;

/** The average brightness around each pixel, which stands in for the paper's color there. */
function averageAround(brightness: Uint8Array, width: number, height: number): Uint8Array {
  const rowLength = width + 1;
  // Each entry sums everything above and to the left, so any box takes four lookups.
  const sums = new Float64Array(rowLength * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += brightness[y * width + x] ?? 0;
      sums[(y + 1) * rowLength + x + 1] = (sums[y * rowLength + x + 1] ?? 0) + rowSum;
    }
  }
  const sumAt = (x: number, y: number) => sums[y * rowLength + x] ?? 0;

  const averages = new Uint8Array(brightness.length);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - AVERAGE_RADIUS);
    const bottom = Math.min(height, y + AVERAGE_RADIUS + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - AVERAGE_RADIUS);
      const right = Math.min(width, x + AVERAGE_RADIUS + 1);
      const sum = sumAt(right, bottom) - sumAt(left, bottom) - sumAt(right, top) + sumAt(left, top);
      averages[y * width + x] = sum / ((right - left) * (bottom - top));
    }
  }
  return averages;
}

/** Collects the dark pixels joined to `start`, clearing each one from `isDark`. */
function takeShape(isDark: Uint8Array, start: number, width: number): number[] {
  const shape = [start];
  isDark[start] = 0;
  // The loop also visits the pixels it adds. Recursion could run out of stack on a large shape.
  for (const pixel of shape) {
    const column = pixel % width;
    const neighbors = [pixel - width, pixel + width];
    if (column > 0) neighbors.push(pixel - 1);
    if (column < width - 1) neighbors.push(pixel + 1);
    for (const neighbor of neighbors) {
      if (!isDark[neighbor]) continue;
      isDark[neighbor] = 0;
      shape.push(neighbor);
    }
  }
  return shape;
}

function shapeHeight(shape: number[], width: number): number {
  let top = Infinity;
  let bottom = 0;
  for (const pixel of shape) {
    const row = Math.floor(pixel / width);
    top = Math.min(top, row);
    bottom = Math.max(bottom, row);
  }
  return bottom - top + 1;
}

function measureBrightness({ data, width, height }: Picture): Uint8Array {
  const brightness = new Uint8Array(width * height);
  for (let pixel = 0; pixel < brightness.length; pixel++) {
    const [red = 0, green = 0, blue = 0] = [data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]];
    brightness[pixel] = red * 0.3 + green * 0.6 + blue * 0.1;
  }
  return brightness;
}

function paintWhiteAround({ data, width, height }: Picture, pixel: number): void {
  const column = pixel % width;
  const row = Math.floor(pixel / width);
  for (let y = Math.max(0, row - EDGE); y <= Math.min(height - 1, row + EDGE); y++) {
    for (let x = Math.max(0, column - EDGE); x <= Math.min(width - 1, column + EDGE); x++) {
      data.fill(WHITE, (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
  }
}

/**
 * Turns the paper white and paints over anything too tall to be a letter, in
 * place: a barcode's bars, the box around it, artwork. Text recognition takes a
 * boxed barcode for a picture and skips the ISBN printed above it.
 */
export function hideTallShapes(picture: Picture): void {
  const { data, width, height } = picture;
  const brightness = measureBrightness(picture);
  const paper = averageAround(brightness, width, height);
  const isDark = brightness.map((value, pixel) => (value < (paper[pixel] ?? 0) * DARK_RATIO ? 1 : 0));

  // The painted shapes would stand out against gray paper as new ones.
  brightness.forEach((value, pixel) => {
    const flattened = Math.min(WHITE, (value * WHITE) / ((paper[pixel] ?? WHITE) * PAPER_RATIO));
    data.fill(flattened, pixel * 4, pixel * 4 + 3);
  });

  for (let pixel = 0; pixel < isDark.length; pixel++) {
    if (!isDark[pixel]) continue;
    const shape = takeShape(isDark, pixel, width);
    if (shapeHeight(shape, width) <= height * TALLEST_LETTER) continue;
    shape.forEach((shapePixel) => paintWhiteAround(picture, shapePixel));
  }
}
