// Each platform's usual box, its width over its height. Boxes that come in several
// shapes are left out. Apart from the names in platforms.ts, which only the server
// needs, to keep the vault's download small.
const BOX_SHAPES: Record<string, number> = {
  PS5: 0.8,
  PS4: 0.8,
  PS3: 0.87,
  PS2: 0.71,
  PS1: 1,
  PSP: 0.58,
  "PS Vita": 0.78,
  "Xbox Series X|S": 0.8,
  "Xbox One": 0.79,
  "Xbox 360": 0.71,
  Xbox: 0.71,
  "Switch 2": 0.62,
  Switch: 0.62,
  "Wii U": 0.71,
  Wii: 0.71,
  GameCube: 0.71,
  N64: 1.4,
  SNES: 1.38,
  NES: 0.72,
  "3DS": 1.12,
  DS: 1.12,
  GBA: 1,
  GBC: 1,
  "Game Boy": 1,
  Genesis: 0.71,
  Dreamcast: 1,
};

/** The shape most of a platform's boxes share, or null when they vary or it isn't known. */
export const platformBoxShape = (platform: string): number | null => BOX_SHAPES[platform] ?? null;
