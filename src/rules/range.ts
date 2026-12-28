import type { Day } from '../health/source';
import { byDay, sumUp, type Measure } from './count';
import { addDays, addMonths, daysFrom, firstOfMonth, lastOfMonth, mondayOf } from './day';
import { goalOn, type Goal } from './goal';

export type Kind = 'day' | 'week' | 'month' | 'year';

export type Bar = {
  key: string; // the day, the month 'YYYY-MM' in a year, the hour '00' to '23' in a day
  from: string;
  to: string;
  value: number | null;
  now: boolean;
  future: boolean;
};

/** The calendar day, week, month or year: the present one (back 0), the one before it (1) … */
export function rangeOf(kind: Kind, today: string, back: number): { from: string; to: string } {
  if (kind === 'day') {
    const day = addDays(today, -back);
    return { from: day, to: day };
  }
  if (kind === 'week') {
    const from = addDays(mondayOf(today), -7 * back);
    return { from, to: addDays(from, 6) };
  }
  if (kind === 'month') {
    const from = addMonths(firstOfMonth(today), -back);
    return { from, to: lastOfMonth(from) };
  }
  const year = Number(today.slice(0, 4)) - back;
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

const two = (n: number) => String(n).padStart(2, '0');

/**
 * The bars of a stretch and its numbers. `hours` are those of the day that is shown, `hour` the present one: without it no hour of
 * today counts as present or still to come. Only steps are known by the hour.
 */
export function barsOf(kind: Kind, back: number, today: string, days: Day[], hours?: (number | null)[], hour?: number, of: Measure = 'steps') {
  const { from, to } = rangeOf(kind, today, back);
  const all = byDay(days, today, of);
  const entries = [...all].filter(([day]) => day >= from && day <= to);

  let bars: Bar[];
  if (kind === 'day') {
    bars = Array.from({ length: 24 }, (_, i) => {
      const future = from > today || (from === today && hour !== undefined && i > hour);
      const steps = future ? null : hours?.[i] ?? null;
      return { key: two(i), from, to, value: steps === null ? null : Math.floor(steps), now: from === today && i === hour, future };
    });
  } else if (kind === 'year') {
    bars = Array.from({ length: 12 }, (_, i) => {
      const first = `${from.slice(0, 4)}-${two(i + 1)}-01`;
      const last = lastOfMonth(first);
      const value = sumUp(entries.filter(([day]) => day >= first && day <= last), today).average;
      return { key: first.slice(0, 7), from: first, to: last, value, now: today >= first && today <= last, future: first > today };
    });
  } else {
    bars = daysFrom(from, to).map((day) => (
      { key: day, from: day, to: day, value: all.get(day) ?? null, now: day === today, future: day > today }
    ));
  }
  return { from, to, bars, ...sumUp(entries, today) };
}

/**
 * On how many days of a stretch the goal was reached, of those up to today that had one, each judged by the goal that held on it. null:
 * none had one.
 */
export function goalDaysOf(from: string, to: string, days: Day[], goals: Goal[], today: string): { reached: number; had: number } | null {
  const steps = byDay(days, today, 'steps');
  let reached = 0;
  let had = 0;
  for (const day of daysFrom(from, to < today ? to : today)) {
    const goal = goalOn(day, goals);
    if (goal === null) continue;
    had += 1;
    if ((steps.get(day) ?? 0) >= goal) reached += 1;
  }
  return had ? { reached, had } : null;
}

/** The goal of each bar beside each other: one line for as long as it is the same, none where there was none. from, to: the first and the last bar. */
export function linesOf(goals: (number | null)[]): { from: number; to: number; steps: number }[] {
  const lines: { from: number; to: number; steps: number }[] = [];
  goals.forEach((steps, i) => {
    const last = lines[lines.length - 1];
    if (steps === null) return;
    if (last && last.to === i - 1 && last.steps === steps) last.to = i;
    else lines.push({ from: i, to: i, steps });
  });
  return lines;
}

/** How one amount stands against another, in words' five steps: far less -2 … much the same 0 … far more 2. null: nothing to compare with. */
export function compare(now: number | null, before: number | null): -2 | -1 | 0 | 1 | 2 | null {
  if (now === null || before === null || before <= 0) return null;
  const more = ((now - before) * 100) / before; // in percent; so that 5 % is not a hair more than 5 %
  return more > 20 ? 2 : more > 5 ? 1 : more >= -5 ? 0 : more >= -20 ? -1 : -2;
}
