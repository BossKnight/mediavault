import { FILTER_KEYS, formatLabel, platformName, type FilterChoices, type FilterKey, type MediaType } from "@/types/media";

/** What a filter is called in a section. */
export function filterLabel(key: FilterKey, mediaType: MediaType): string {
  if (key === "author") return "Author";
  if (key === "series") return "Series";
  if (key === "genre") return "Genre";
  if (key === "date") return "Release date";
  return mediaType === "BOOK" ? "Fiction / Non-fiction" : formatLabel(mediaType);
}

/** What an option is called when the list it came from isn't at hand. */
export function choiceLabel(key: FilterKey, value: string): string {
  return key === "format" ? platformName(value) : value;
}

/** Names a choice on its own, such as "Platform: PlayStation 4". "Fiction" says it all without its filter's name. */
export function describeChoice(key: FilterKey, value: string, mediaType: MediaType): string {
  const name = choiceLabel(key, value);
  return key === "format" && mediaType === "BOOK" ? name : `${filterLabel(key, mediaType)}: ${name}`;
}

/** The filters in use, in a fixed order. */
export function activeChoices(choices: FilterChoices): { key: FilterKey; value: string }[] {
  return FILTER_KEYS.flatMap((key) => {
    const value = choices[key];
    return value ? [{ key, value }] : [];
  });
}
