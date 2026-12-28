import type { Day } from '../health/source';

/** What a day is counted in. */
export type Measure = 'steps' | 'metres' | 'kcal' | 'minutes';

/**
 * The amount of every day up to today on which there is something to be seen, steps as whole ones. Once any day has some, reading works: a
 * today without any is then 0.
 */
export function byDay(days: Day[], today: string, of: Measure): Map<string, number> {
  const found = new Map<string, number>();
  for (const day of days) {
    const amount = day[of];
    if (amount !== null && day.date <= today) found.set(day.date, of === 'steps' ? Math.floor(amount) : amount);
  }
  if (found.size && !found.has(today)) found.set(today, 0);
  return found;
}

/** The same for one day alone, as it is. null: not known, or nothing on a day that is over. */
export function amountOn(days: Day[], date: string, today: string, of: Measure | 'floors'): number | null {
  const amount = days.find((day) => day.date === date)?.[of] ?? null;
  return amount === null && date === today && days.some((day) => day[of] !== null) ? 0 : amount;
}

export const stepsByDay = (days: Day[], today: string) => byDay(days, today, 'steps');

/** The first day with any of it, where its record begins; null while there is none. */
export function firstOf(days: Day[], today: string, of: Measure): string | null {
  return days.find((day) => (day[of] ?? 0) > 0 && day.date <= today)?.date ?? null;
}

/**
 * Total, average and best day of a stretch, given as [day, amount], oldest first. The average is of the whole days with some: today is
 * not over. The best day may be today; of two that are equal, the first.
 */
export function sumUp(entries: [string, number][], today: string) {
  let total = 0;
  let whole = 0;
  let wholeDays = 0;
  let best: { day: string; steps: number } | null = null;
  for (const [day, steps] of entries) {
    total += steps;
    if (day < today && steps > 0) {
      whole += steps;
      wholeDays += 1;
    }
    if (steps > (best?.steps ?? 0)) best = { day, steps };
  }
  return {
    total: entries.length ? total : null,
    average: wholeDays ? Math.floor(whole / wholeDays) : null,
    best,
  };
}
