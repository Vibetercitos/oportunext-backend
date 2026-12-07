/** A deadline as a source gives it: the date and whether oXtunity estimated it. */
export interface SourceDeadline {
  date: string;
  estimated: boolean;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** YYYY-MM-DD from numeric parts, or null if the date does not exist (e.g. 31.02). */
export function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Next time an annual date (month, day) comes, today included. */
export function nextAnnual(month: number, day: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  for (const candidate of [year, year + 1, year + 2]) {
    const date = isoDate(candidate, month, day);
    if (date && date >= today) return date;
  }
  return null;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
  'november', 'december'];

/** "31 July of each year" (or "every year"): a recurring date stated by the source. */
export function annualDateIn(text: string, today: string): string | null {
  const match = /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(?:of\s+)?(?:each|every)\s+year\b/i.exec(text);
  if (!match) return null;
  return nextAnnual(MONTHS.indexOf(match[2].toLowerCase()) + 1, Number(match[1]), today);
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Month number (1-12) of a Spanish month name ("setiembre" too), or 0. */
export function spanishMonth(name: string): number {
  const month = name.toLowerCase().replace(/^setiembre$/, 'septiembre');
  return MESES.indexOf(month) + 1;
}

/** YYYY-MM-DD from "8", "octubre", "2026", or null if it is not a date. */
export function spanishDate(
  day: string,
  month: string,
  year: string | number,
): string | null {
  const number = spanishMonth(month);
  return number ? isoDate(Number(year), number, Number(day)) : null;
}

/**
 * The deadline a source published for its last call: as is if it has not
 * passed; otherwise the same day a year later, marked as estimated.
 */
export function publishedOrNextYear(
  date: string,
  today: string,
): SourceDeadline {
  if (date >= today) return { date, estimated: false };
  const next = nextAnnual(
    Number(date.slice(5, 7)),
    Number(date.slice(8, 10)),
    today,
  );
  return next ? { date: next, estimated: true } : { date, estimated: false };
}
