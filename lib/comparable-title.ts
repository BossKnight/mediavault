/** Ignores what spines and catalogs write differently: case, accents, punctuation, articles and character width. */
export function comparableTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/^(.*), (the|a|an)$/, "$2 $1")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) (?=.)/, "");
}

/** Also ignores spaces, which Japanese titles use differently: "MOTHER2" and "Mother 2". */
export const squashedTitle = (title: string) => comparableTitle(title).replaceAll(" ", "");

/** RAWG adds the year to some titles that others share, such as "DOOM (2016)". */
export const withoutYear = (title: string) => title.replace(/\s*\((?:19|20)\d{2}\)$/, "");
