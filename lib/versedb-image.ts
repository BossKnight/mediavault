// The only host VerseDB keeps pictures on, and the only one next/image may load them from.
const VERSEDB_MEDIA = "https://media.versedb.com/";

export const isVerseDbImage = (url: string) => url.startsWith(VERSEDB_MEDIA);
