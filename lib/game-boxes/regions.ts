const NORTH_AMERICAN = ["North America", "United States", "Canada", "World", ""];
const JAPANESE = ["Japan"];
const JAPANESE_CONSOLES = ["Famicom", "Super Famicom"];

/** Whether a title is the one a game was sold under in Japan only. */
const isJapaneseTitle = (title: string) => /^pocket monsters\b/i.test(title);

/** Where the box someone owns was most likely sold, by LaunchBox's names, best first. */
export function boxRegions(platform: string, title: string, isJapaneseRelease = false): readonly string[] {
  const isJapanese = isJapaneseRelease || JAPANESE_CONSOLES.includes(platform) || isJapaneseTitle(title);
  return isJapanese ? JAPANESE : NORTH_AMERICAN;
}
