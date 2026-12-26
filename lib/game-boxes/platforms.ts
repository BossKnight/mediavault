interface BoxPlatform {
  // LaunchBox's name for it.
  catalogName: string;
  // Its usual box's width over its height. Left out where boxes come in several shapes.
  shape?: number;
}

const BOX_PLATFORMS: Record<string, BoxPlatform> = {
  PS5: { catalogName: "Sony Playstation 5", shape: 0.8 },
  PS4: { catalogName: "Sony Playstation 4", shape: 0.8 },
  PS3: { catalogName: "Sony Playstation 3", shape: 0.87 },
  PS2: { catalogName: "Sony Playstation 2", shape: 0.71 },
  PS1: { catalogName: "Sony Playstation", shape: 1 },
  PSP: { catalogName: "Sony PSP", shape: 0.58 },
  "PS Vita": { catalogName: "Sony Playstation Vita", shape: 0.78 },
  "Xbox Series X|S": { catalogName: "Microsoft Xbox Series X/S", shape: 0.8 },
  "Xbox One": { catalogName: "Microsoft Xbox One", shape: 0.79 },
  "Xbox 360": { catalogName: "Microsoft Xbox 360", shape: 0.71 },
  Xbox: { catalogName: "Microsoft Xbox", shape: 0.71 },
  "Switch 2": { catalogName: "Nintendo Switch 2", shape: 0.62 },
  Switch: { catalogName: "Nintendo Switch", shape: 0.62 },
  "Wii U": { catalogName: "Nintendo Wii U", shape: 0.71 },
  Wii: { catalogName: "Nintendo Wii", shape: 0.71 },
  GameCube: { catalogName: "Nintendo GameCube", shape: 0.71 },
  N64: { catalogName: "Nintendo 64", shape: 1.4 },
  SNES: { catalogName: "Super Nintendo Entertainment System", shape: 1.38 },
  "Super Famicom": { catalogName: "Super Nintendo Entertainment System" },
  NES: { catalogName: "Nintendo Entertainment System", shape: 0.72 },
  Famicom: { catalogName: "Nintendo Entertainment System" },
  "3DS": { catalogName: "Nintendo 3DS", shape: 1.12 },
  DS: { catalogName: "Nintendo DS", shape: 1.12 },
  GBA: { catalogName: "Nintendo Game Boy Advance", shape: 1 },
  GBC: { catalogName: "Nintendo Game Boy Color", shape: 1 },
  "Game Boy": { catalogName: "Nintendo Game Boy", shape: 1 },
  Genesis: { catalogName: "Sega Genesis", shape: 0.71 },
  Saturn: { catalogName: "Sega Saturn" },
  Dreamcast: { catalogName: "Sega Dreamcast", shape: 1 },
  PC: { catalogName: "Windows" },
};

/** LaunchBox's name for a platform, or null for one it isn't known to list. */
export const catalogPlatformName = (platform: string): string | null => BOX_PLATFORMS[platform]?.catalogName ?? null;

/** The shape most of a platform's boxes share, or null when they vary or it isn't known. */
export const platformBoxShape = (platform: string): number | null => BOX_PLATFORMS[platform]?.shape ?? null;
