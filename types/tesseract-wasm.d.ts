// The package's own types can't be found through its `exports`. These cover
// just what the app uses.
declare module "tesseract-wasm" {
  export interface TextItem {
    text: string;
    rect: { left: number; top: number; right: number; bottom: number };
  }

  export class OCRClient {
    constructor(options: { wasmBinary: ArrayBuffer });
    loadModel(model: ArrayBuffer): Promise<void>;
    loadImage(image: ImageData): Promise<void>;
    getText(): Promise<string>;
    getTextBoxes(unit: "word" | "line"): Promise<TextItem[]>;
    destroy(): Promise<void>;
  }
}
