import { languageName } from "@/lib/publication-facts";

// Library catalogs write languages and countries as MARC codes, which Open Library passes on.
const MARC_LANGUAGES: Record<string, string> = {
  ara: "ar", bul: "bg", cat: "ca", chi: "zh", cze: "cs", dan: "da", dut: "nl", eng: "en", fin: "fi", fre: "fr",
  ger: "de", gle: "ga", gre: "el", heb: "he", hin: "hi", hrv: "hr", hun: "hu", ice: "is", ind: "id", ita: "it",
  jpn: "ja", kor: "ko", lat: "la", nor: "no", per: "fa", pol: "pl", por: "pt", rum: "ro", rus: "ru", slo: "sk",
  slv: "sl", spa: "es", srp: "sr", swe: "sv", tha: "th", tur: "tr", ukr: "uk", vie: "vi", wel: "cy",
};

const MARC_COUNTRIES: Record<string, string> = {
  ag: "Argentina", at: "Australia", au: "Austria", be: "Belgium", bl: "Brazil", bu: "Bulgaria", cl: "Chile",
  cc: "China", ck: "Colombia", ci: "Croatia", xr: "Czech Republic", dk: "Denmark", ua: "Egypt", fi: "Finland",
  fr: "France", gw: "Germany", gr: "Greece", hk: "Hong Kong", hu: "Hungary", ic: "Iceland", ii: "India",
  io: "Indonesia", ie: "Ireland", is: "Israel", it: "Italy", ja: "Japan", my: "Malaysia", mx: "Mexico",
  ne: "Netherlands", nz: "New Zealand", no: "Norway", ph: "Philippines", pl: "Poland", po: "Portugal", rm: "Romania",
  ru: "Russia", rb: "Serbia", si: "Singapore", xo: "Slovakia", xv: "Slovenia", sa: "South Africa", ko: "South Korea",
  sp: "Spain", sw: "Sweden", sz: "Switzerland", ch: "Taiwan", th: "Thailand", tu: "Turkey", un: "Ukraine",
  vm: "Vietnam",
};

// These have a code for each state or province, such as "nyu" for New York, which ends in the country's letter.
const MARC_REGIONS: Record<string, string> = { u: "United States", c: "Canada", k: "United Kingdom", a: "Australia" };

/** The language codes a book can have, by name. */
export const BOOK_LANGUAGES: readonly string[] = Object.values(MARC_LANGUAGES).sort((a, b) =>
  (languageName(a) ?? a).localeCompare(languageName(b) ?? b, "en"),
);

/** The countries a book can be from. */
export const BOOK_COUNTRIES: readonly string[] = [
  ...new Set([...Object.values(MARC_COUNTRIES), ...Object.values(MARC_REGIONS)]),
].sort((a, b) => a.localeCompare(b, "en"));

/** The country a MARC code such as "nyu" or "fr " names, or null for one that isn't on the list. */
export function readMarcCountry(code: string | undefined): string | null {
  const place = code?.trim().toLowerCase() ?? "";
  const country = place.length === 3 ? MARC_REGIONS[place.at(-1)!] : MARC_COUNTRIES[place];
  return country ?? null;
}

/** The language of a MARC code such as "eng", or of an everyday one such as "en" or "pt-BR". */
export function readBookLanguage(code: string | undefined): string | null {
  const language = code?.trim().toLowerCase().split("-")[0] ?? "";
  if (BOOK_LANGUAGES.includes(language)) return language;
  return MARC_LANGUAGES[language] ?? null;
}
