import { DayOfWeek } from '../types/models';

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Formats a Date object as local YYYY-MM-DD without UTC drift. */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses a YYYY-MM-DD string into a local midnight Date. */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/** Adds deltaDays to a YYYY-MM-DD string and returns YYYY-MM-DD. */
export function addDays(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateString(d);
}

/** Returns 0..6 (Sun..Sat) for a YYYY-MM-DD string. */
export function getDayOfWeek(dateStr: string): DayOfWeek {
  return parseLocalDate(dateStr).getDay() as DayOfWeek;
}

export function getDayName(dayOfWeek: DayOfWeek): string {
  return DAY_NAMES[dayOfWeek];
}

export function getShortDayName(dayOfWeek: DayOfWeek): string {
  return SHORT_DAY_NAMES[dayOfWeek];
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/** Lists all YYYY-MM-DD dates between startDate and endDate inclusive. */
export function enumerateDates(startDate: string, endDate: string): string[] {
  if (startDate > endDate) return [];
  const dates: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
