/** A company that worked on a game. One company can have several parts in it. */
export interface InvolvedCompany {
  developer?: boolean;
  publisher?: boolean;
  company?: { name: string };
}

export const COMPANY_FIELDS = [
  "involved_companies.developer",
  "involved_companies.publisher",
  "involved_companies.company.name",
];

/** The first company IGDB lists with this part in a game. */
export function findCompany(companies: InvolvedCompany[] | undefined, part: "developer" | "publisher"): string | null {
  return companies?.find((involved) => involved[part])?.company?.name ?? null;
}
