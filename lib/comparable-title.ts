/** A title's words alone, in lower case: no accents, punctuation or character width. */
export function plainTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Ignores what spines and catalogs write differently: what plainTitle does, and articles. */
export function comparableTitle(title: string): string {
  const inOrder = title.normalize("NFKD").replace(/^(.*), (the|a|an)$/i, "$2 $1");
  return plainTitle(inOrder).replace(/^(the|a|an) (?=.)/, "");
}

/** Also ignores spaces, which Japanese titles use differently: "MOTHER2" and "Mother 2". */
export const squashedTitle = (title: string) => comparableTitle(title).replaceAll(" ", "");

/** RAWG adds the year to some titles that others share, such as "DOOM (2016)". */
export const withoutYear = (title: string) => title.replace(/\s*\((?:19|20)\d{2}\)$/, "");
