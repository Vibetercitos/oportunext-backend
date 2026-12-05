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
