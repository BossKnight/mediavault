const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEAR = /(?<!\d)(?:1[4-9]|20)\d{2}(?!\d)/;
const ISO = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
const MONTH_FIRST = /^([a-z]{3,9})\.?\s+(?:(\d{1,2})(?:st|nd|rd|th)?,?\s+)?(\d{4})$/i;
const DAY_FIRST = /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(\d{4})$/i;

const monthNumber = (name = "") => MONTHS.findIndex((month) => name.toLowerCase().startsWith(month.toLowerCase())) + 1;

function toIsoDate(year = "", month?: number, day?: number): string | null {
  if (!YEAR.test(year)) return null;
  if (month === undefined) return year;
  if (month < 1 || month > 12) return null;
  const yearAndMonth = `${year}-${String(month).padStart(2, "0")}`;
  if (day === undefined) return yearAndMonth;
  const lastDay = new Date(Date.UTC(Number(year), month, 0)).getUTCDate();
  return day >= 1 && day <= lastDay ? `${yearAndMonth}-${String(day).padStart(2, "0")}` : null;
}

const optionalNumber = (digits?: string) => (digits ? Number(digits) : undefined);

/** "March 5, 2009" as "2009-03-05", "March 2009" as "2009-03" and "2009" as itself. Null for anything else. */
export function parsePublicationDate(text: string): string | null {
  const date = text.trim();
  const iso = ISO.exec(date);
  if (iso) return toIsoDate(iso[1], optionalNumber(iso[2]), optionalNumber(iso[3]));
  const monthFirst = MONTH_FIRST.exec(date);
  if (monthFirst) return toIsoDate(monthFirst[3], monthNumber(monthFirst[1]), optionalNumber(monthFirst[2]));
  const dayFirst = DAY_FIRST.exec(date);
  if (dayFirst) return toIsoDate(dayFirst[3], monthNumber(dayFirst[2]), Number(dayFirst[1]));
  return null;
}

/** A provider's date. One it wrote in a way that could be misread, such as "03/05/2009", gives only its year. */
export function readProviderDate(text: string | undefined): string | null {
  if (!text) return null;
  return parsePublicationDate(text) ?? YEAR.exec(text)?.[0] ?? null;
}

/** "2009-03-05" as "Mar 5, 2009", and a month or year on its own as just that. */
export function formatPublicationDate(date: string): string {
  const [year, month, day] = date.split("-");
  if (!month) return date;
  const monthName = MONTHS[Number(month) - 1];
  return day ? `${monthName} ${Number(day)}, ${year}` : `${monthName} ${year}`;
}
