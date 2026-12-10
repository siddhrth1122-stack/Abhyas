// India Standard Time helpers. IST is always UTC+05:30 (no daylight saving time, architecture RA2-6). Client-safe.

export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

// The IST calendar date of an instant, as YYYY-MM-DD.
export function istDate(at: Date): string {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

// The instant of a given IST wall-clock time on an IST date (YYYY-MM-DD).
export function istTime(date: string, hours: number, minutes = 0): Date {
  const utcMidnight = Date.parse(`${date}T00:00:00Z`);
  return new Date(utcMidnight - IST_OFFSET_MS + (hours * 60 + minutes) * 60 * 1000);
}

// The IST date `days` days after the given IST date (negative for earlier).
export function addIstDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
