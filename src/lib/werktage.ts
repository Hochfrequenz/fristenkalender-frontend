// Validation and formatting for the Werktage page (/werktage/).

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;
export const MAX_TAGE = 999;

/** A real calendar date `YYYY-MM-DD` in the years 1900 to 2100, else false. */
export function isValidStart(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** A whole number from -999 to 999, not 0. Returns it, or null. */
export function parseTage(text: string): number | null {
  if (!/^[-+]?\d+$/.test(text)) return null;
  const n = Number(text);
  if (n === 0 || Math.abs(n) > MAX_TAGE) return null;
  return n;
}

/** "Montag, 28.12.2026" for a date-only value; UTC so that no day shifts. */
export function formatResult(isoDate: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    timeZone: "UTC",
  }).format(date);
  const day = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return `${weekday}, ${day}`;
}
