// TMDB has photos of people at 45, 185 and 632 wide. They show at 40, so this stays sharp on phones.
const PHOTO_BASE = "https://image.tmdb.org/t/p/w185";

export const personPhotoUrl = (person: { photoPath: string | null } | null): string | null =>
  person?.photoPath ? `${PHOTO_BASE}${person.photoPath}` : null;
