// The package's own types can't be found through its `exports`. These cover
// just what the ISBN reader uses.
declare module "tesseract-wasm" {
  export class OCRClient {
    constructor(options: { wasmBinary: ArrayBuffer });
    loadModel(model: ArrayBuffer): Promise<void>;
    loadImage(image: ImageData): Promise<void>;
    getText(): Promise<string>;
    destroy(): Promise<void>;
  }
}
