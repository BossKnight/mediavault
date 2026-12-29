export type CoverMediaCategory = "book" | "comic" | "movie_tv" | "game";

export interface OcrLineInput {
  text: string;
  /** Optional bounding box height in pixels */
  height?: number;
  /** Optional normalized vertical center 0..1 (0 = top edge, 1 = bottom edge) */
  yCenter?: number;
}

export interface CoverQueryHints {
  volume?: number;
  issue?: number;
  platform?: string;
}

export interface ExtractedCoverQuery {
  primaryQuery: string;
  secondaryQuery: string | null;
  hints: CoverQueryHints;
  rawText: string;
}

interface ScoredLine {
  index: number;
  text: string;
  score: number;
}

const MAX_QUERY_LENGTH = 80;
const VOLUME_REGEX = /\b(?:vol(?:ume)?\.?|v\.?|book|tome)\s*0*(\d{1,3})\b/i;
const ISSUE_HASH_REGEX = /(?:^|\s)#\s*0*(\d{1,4})\b/;
const ISSUE_WORD_REGEX = /\bissue\s*#?\s*0*(\d{1,4})\b/i;

const PLATFORM_PATTERNS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(?:playstation\s*5|ps5)\b/gi, label: "PS5" },
  { pattern: /\b(?:playstation\s*4|ps4)\b/gi, label: "PS4" },
  { pattern: /\bnintendo\s+switch\b|^\s*switch\s*$/gi, label: "Nintendo Switch" },
  { pattern: /\bxbox\s+series\s*x(?:\s*\|\s*s)?\b/gi, label: "Xbox Series X" },
  { pattern: /\bxbox\s+one\b/gi, label: "Xbox One" },
  { pattern: /\bwii\s*u\b/gi, label: "Wii U" },
  { pattern: /\b(?:nintendo\s+)?3ds\b/gi, label: "3DS" },
  { pattern: /\bpc\s*dvd(?:-rom)?\b/gi, label: "PC" },
];

const UNIVERSAL_NOISE: readonly RegExp[] = [
  /\b(?:limited|collector'?s|special|deluxe|anniversary|standard)\s+edition\b/gi,
  /\bofficial\b/gi,
];

const CATEGORY_NOISE: Readonly<Record<CoverMediaCategory, readonly RegExp[]>> = {
  book: [
    /#?\s*1?\s*new\s+york\s+times\s+bestseller\b/gi,
    /\b(?:national|international)\s+bestseller\b/gi,
    /\b(?:pulitzer\s+prize|a\s+novel|a\s+memoir|unabridged|penguin\s+classics)\b/gi,
    /\b(?:foreword|introduction)\s+by\s+.+$/gi,
    /\bnow\s+a\s+major\s+motion\s+picture\b/gi,
  ],
  movie_tv: [
    /\b4k\s+ultra\s+hd\b/gi,
    /\b(?:ultra\s+hd|blu-?ray|dvd|digital\s+(?:code|copy)|hdr10\+?|hdr)\b/gi,
    /\b(?:dolby\s+vision|dolby\s+atmos|widescreen|director'?s\s+cut|extended\s+edition)\b/gi,
    /\b(?:the\s+complete\s+series|season\s+\d+|rated\s+[a-z0-9-]+|pg-?13|mpaa)\b/gi,
  ],
  game: [
    // \b never matches after a "+" that ends the line, so the end is checked with (?!\w).
    /\b(?:esrb|everyone\s*10\+?|mature\s*17\+?|rp)(?!\w)/gi,
    /\b(?:online\s+play|internet\s+required|game\s+of\s+the\s+year|goty)\b/gi,
    /\b(?:only\s+on\s+playstation|smart\s+delivery|sony\s+interactive|microsoft)\b/gi,
    /\b(?:ubisoft|electronic\s+arts|bandai\s+namco|capcom|square\s+enix)\b/gi,
  ],
  comic: [
    /\b(?:shonen\s+jump|viz\s+media|kodansha|yen\s+press|dark\s+horse)\b/gi,
    /\b(?:image\s+comics|marvel\s+comics|dc\s+comics)\b/gi,
    /\b(?:parental\s+advisory|mature\s+readers|rated\s+t\+?|rated\s+m)\b/gi,
  ],
};

// Titles use these too ("Original Sin", "Teen Titans"), so they only count as noise when alone on a line.
const WHOLE_LINE_NOISE: Readonly<Record<CoverMediaCategory, RegExp>> = {
  book: /^(?:original|vintage)$/i,
  movie_tv: /^original$/i,
  game: /^(?:original|everyone|teen)$/i,
  comic: /^original$/i,
};

function toLineInputs(input: string | OcrLineInput[]): { lines: OcrLineInput[]; rawText: string } {
  if (typeof input === "string") {
    const lines = input.split(/\r?\n/).map((text) => ({ text }));
    return { lines, rawText: input };
  }
  return { lines: input, rawText: input.map((line) => line.text).join("\n") };
}

function cleanDecorators(text: string): string {
  return text
    .replace(/^[|•©™®*~_+:/\\-]+|[|•©™®*~_+:/\\-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isValidLine(text: string): boolean {
  const alnum = text.match(/[a-z0-9]/gi)?.length ?? 0;
  if (alnum < 2) {
    return false;
  }
  const nonSpace = text.replace(/\s+/g, "").length;
  return nonSpace > 0 && alnum / nonSpace >= 0.5;
}

function extractHintsAndStrip(
  text: string,
  category: CoverMediaCategory,
  hints: CoverQueryHints,
): string {
  let out = text;

  if (category === "comic" || category === "book") {
    const volMatch = out.match(VOLUME_REGEX);
    if (volMatch && hints.volume === undefined) {
      hints.volume = Number(volMatch[1]);
      out = out.replace(VOLUME_REGEX, " ");
    }
  }

  if (category === "comic") {
    const issueMatch = out.match(ISSUE_HASH_REGEX) ?? out.match(ISSUE_WORD_REGEX);
    if (issueMatch && hints.issue === undefined) {
      hints.issue = Number(issueMatch[1]);
      out = out.replace(ISSUE_HASH_REGEX, " ").replace(ISSUE_WORD_REGEX, " ");
    }
  }

  if (category === "game") {
    for (const { pattern, label } of PLATFORM_PATTERNS) {
      if (pattern.test(out)) {
        if (!hints.platform) {
          hints.platform = label;
        }
        out = out.replace(pattern, " ");
      }
      pattern.lastIndex = 0;
    }
  }

  return out;
}

function stripNoisePhrases(text: string, category: CoverMediaCategory): string {
  let out = text;
  const patterns = [...UNIVERSAL_NOISE, ...CATEGORY_NOISE[category]];
  for (const pattern of patterns) {
    out = out.replace(pattern, " ");
    pattern.lastIndex = 0;
  }
  const cleaned = cleanDecorators(out);
  return WHOLE_LINE_NOISE[category].test(cleaned) ? "" : cleaned;
}

function scoreLine(line: OcrLineInput, cleanedText: string, maxHeight: number): number {
  const words = cleanedText.split(" ").filter(Boolean);
  const alnum = cleanedText.match(/[a-z0-9]/gi)?.length ?? 0;
  const nonSpace = cleanedText.replace(/\s+/g, "").length || 1;

  const lexicalScore = (alnum / nonSpace) * (words.length >= 2 && words.length <= 6 ? 1.5 : 1.0);
  const heightBonus =
    maxHeight > 0 && typeof line.height === "number" ? (line.height / maxHeight) * 2.0 : 0;
  const positionBonus =
    typeof line.yCenter === "number" ? (line.yCenter <= 0.65 ? 0.8 : -0.3) : 0;

  return lexicalScore + heightBonus + positionBonus;
}

function formatComicQuery(base: string, hints: CoverQueryHints): string {
  if (!base) {
    return "";
  }
  if (hints.volume !== undefined && !VOLUME_REGEX.test(base)) {
    return `${base} Vol. ${hints.volume}`.slice(0, MAX_QUERY_LENGTH).trim();
  }
  if (hints.issue !== undefined && !ISSUE_HASH_REGEX.test(base)) {
    return `${base} #${hints.issue}`.slice(0, MAX_QUERY_LENGTH).trim();
  }
  return base;
}

function buildCandidates(
  scored: ScoredLine[],
  category: CoverMediaCategory,
  hints: CoverQueryHints,
): { primaryQuery: string; secondaryQuery: string | null } {
  const [top, runnerUp] = [...scored].sort((a, b) => b.score - a.score);
  if (!top) {
    return { primaryQuery: "", secondaryQuery: null };
  }

  const adjacent = scored
    .filter((line) => Math.abs(line.index - top.index) === 1 && line.score >= top.score * 0.65)
    .sort((a, b) => b.score - a.score)[0];

  let primaryBase = top.text;
  let combined = false;

  if (adjacent) {
    const ordered = top.index < adjacent.index ? [top.text, adjacent.text] : [adjacent.text, top.text];
    const joined = ordered.join(" ");
    if (joined.length <= MAX_QUERY_LENGTH) {
      primaryBase = joined;
      combined = true;
    }
  }

  const primaryQuery =
    category === "comic"
      ? formatComicQuery(primaryBase.slice(0, MAX_QUERY_LENGTH).trim(), hints)
      : primaryBase.slice(0, MAX_QUERY_LENGTH).trim();

  let secondaryQuery: string | null = null;
  if (combined && top.text !== primaryQuery) {
    secondaryQuery = top.text;
  } else if (scored.length >= 3 && runnerUp && runnerUp.text !== primaryQuery) {
    secondaryQuery = runnerUp.text;
  }

  return { primaryQuery, secondaryQuery };
}

export function extractCoverSearchCandidates(
  input: string | OcrLineInput[],
  category: CoverMediaCategory,
): ExtractedCoverQuery {
  const { lines, rawText } = toLineInputs(input);
  const hints: CoverQueryHints = {};
  const maxHeight = lines.reduce(
    (max, line) => (typeof line.height === "number" && line.height > max ? line.height : max),
    0,
  );

  const scored: ScoredLine[] = [];

  lines.forEach((line, index) => {
    const sanitized = cleanDecorators(line.text);
    if (!sanitized) {
      return;
    }
    const withoutHints = extractHintsAndStrip(sanitized, category, hints);
    const cleaned = stripNoisePhrases(withoutHints, category);
    if (!isValidLine(cleaned)) {
      return;
    }
    scored.push({
      index,
      text: cleaned,
      score: scoreLine(line, cleaned, maxHeight),
    });
  });

  const { primaryQuery, secondaryQuery } = buildCandidates(scored, category, hints);

  return {
    primaryQuery,
    secondaryQuery,
    hints,
    rawText,
  };
}
