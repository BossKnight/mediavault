/** The longest plot saved automatically, about 100 words. */
export const MAX_PLOT_LENGTH = 600;

/** Wording that sells or describes one printing, release or collection instead of the story. */
const ABOUT_THE_EDITION = [
  /\b(hardcover|paperback|slipcased?|leather-look|quarterbound)\b/i,
  /\b(deluxe|special|enhanced|collector['’]s|collectible|illustrated|revised) edition/i,
  /\bin full color\b/i,
  /\bprinted in \w+ (and \w+|colors)\b/i,
  /\bthis (new |deluxe |one-volume )*(edition|volume|reprint)\b/i,
  /\b(introduction|foreword|afterword) by\b/i,
  /\bnew york times\b.*\bbest-?sell/i,
  /\bgraphic novel editions?\b/i,
  /\b(first|originally) published\b/i,
  /\bcopies\b.*\bsold\b/i,
  /^collects\b/i,
  /^(reprint|original)\.$/i,
];

/** The same for games, whose texts are often release histories or store pages. */
const ABOUT_THE_RELEASE = [
  // Only of games, since a story can have a virus released in a city.
  /^(?=.*\b(game|version|series|title|compilation)s?\b).*\b(developed|published|ported|released)\b/i,
  /\b(positive|negative|mixed) reviews\b|\bcommercial success\b|\bcopies worldwide\b/i,
  /\b(installment|instalment|entry|title|game) (in|of) (the|its) .*\b(series|franchise|trilogy)\b/i,
  /\b(pre-?order|pre-?purchase|dlc|eshop|1080p|trophies|system software)\b/i,
  /\b(this game supports|also known as|known in japan as|best-selling)\b/i,
  /^(winner|note|key features|features):/i,
];

const PLOT_SECTION = /^\s*(?:#{2,}\s*(?:plot|story|premise|synopsis)[^\n]*|(?:plot|story|synopsis):?)\s*\n([\s\S]*?)(?=^\s*#{2,}|(?![\s\S]))/im;
const HEADING = /^\s*#{2,}[^\n]*$/gm;
// An initial, as in "J. Tolkien", doesn't end a sentence.
const SENTENCE_BREAK = /(?<=[.!?]["”’)]?)(?<!(?:^|[\s.])\p{Lu}\.)\s+(?=[\p{Lu}\p{N}"“‘'(])/u;

const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" };

function toPlainText(text: string): string {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/\s*(?:--|—)\s*provided by publisher\.?/gi, "")
    .replace(/&(?:amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(HEADING, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** As many whole sentences as fit, or the start of the first one when even that is too long. */
function shorten(sentences: string[]): string {
  let plot = "";
  for (const sentence of sentences) {
    const longer = plot ? `${plot} ${sentence}` : sentence;
    if (longer.length > MAX_PLOT_LENGTH) break;
    plot = longer;
  }
  const [first = ""] = sentences;
  return plot || `${first.slice(0, MAX_PLOT_LENGTH - 1).replace(/\s+\S*$/, "")}…`;
}

/**
 * A provider's description as one short paragraph about the story, or null when
 * nothing in it is. It goes by wording, so some that aren't plots still get through.
 */
export function toPlot(description: string | null, mediaType: string): string | null {
  if (!description) return null;
  const unwanted = mediaType === "GAME" ? [...ABOUT_THE_EDITION, ...ABOUT_THE_RELEASE] : ABOUT_THE_EDITION;
  const sentences = toPlainText(description.match(PLOT_SECTION)?.[1] ?? description)
    .split(SENTENCE_BREAK)
    .filter((sentence) => sentence && !unwanted.some((pattern) => pattern.test(sentence)));
  return sentences.length > 0 ? shorten(sentences) : null;
}
