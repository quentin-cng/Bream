// A day is a text 'YYYY-MM-DD' in the phone's own time zone. This is the only place that turns a moment into one.
// Days are counted by the calendar (UTC has no days of 23 or 25 hours), never as 24 hours of local time.

const DAY_MS = 86400000;

const write = (year: number, month: number, date: number) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;

const read = (day: string): [number, number, number] => [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];

const count = (day: string) => {
  const [year, month, date] = read(day);
  return Date.UTC(year, month - 1, date) / DAY_MS;
};

const ofCount = (n: number) => {
  const at = new Date(n * DAY_MS);
  return write(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate());
};

export function dayOf(date: Date): string {
  return write(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** The moment the day begins, local time. */
export function midnight(day: string): Date {
  const [year, month, date] = read(day);
  return new Date(year, month - 1, date);
}

export function addDays(day: string, n: number): string {
  return ofCount(count(day) + n);
}

/** How many days later b is than a: negative when it is earlier. */
export function daysBetween(a: string, b: string): number {
  return count(b) - count(a);
}

/** Every day from first to last, both included; none when last is before first. */
export function daysFrom(first: string, last: string): string[] {
  const from = count(first);
  return Array.from({ length: Math.max(0, count(last) - from + 1) }, (_, i) => ofCount(from + i));
}

/** Monday 0 … Sunday 6. */
export function weekdayOf(day: string): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  // Day 0 of the count, 1 January 1970, was a Thursday.
  return ((((count(day) + 3) % 7) + 7) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export function mondayOf(day: string): string {
  return addDays(day, -weekdayOf(day));
}

export function firstOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

export function lastOfMonth(day: string): string {
  const [year, month] = read(day);
  return ofCount(Date.UTC(year, month, 0) / DAY_MS);
}

/** The same date n months later; a month that is too short gives its last day. */
export function addMonths(day: string, n: number): string {
  const [year, month, date] = read(day);
  const first = ofCount(Date.UTC(year, month - 1 + n, 1) / DAY_MS);
  const last = lastOfMonth(first);
  return date < read(last)[2] ? `${first.slice(0, 8)}${String(date).padStart(2, '0')}` : last;
}
