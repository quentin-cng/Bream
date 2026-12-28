import type { Day } from '../health/source';
import { stepsByDay, sumUp } from './count';
import { addDays, mondayOf, weekdayOf } from './day';
import { goalOn, type Goal } from './goal';

/** The highest of these; of two that are equal, the first. Nothing above 0 is no record. */
function highest(sums: Map<string, number>): [string, number] | null {
  let best: [string, number] | null = null;
  for (const [key, value] of sums) if (value > (best?.[1] ?? 0)) best = [key, value];
  return best;
}

const MONTH = 14; // whole days with steps that a month needs to be anybody's best: three good days are no month

/** Everything since the record begins, the first day with steps. Weeks and months are named by their first day. */
export function recordsOf({ days, today, goals }: { days: Day[]; today: string; goals: Goal[] }) {
  const all = [...stepsByDay(days, today)];
  const weeks = new Map<string, number>();
  const goalDays = new Map<string, number>();
  const months = new Map<string, [string, number][]>();
  let first: string | null = null;
  for (const entry of all) {
    const [day, steps] = entry;
    if (steps > 0) first ??= day;
    const monday = mondayOf(day);
    weeks.set(monday, (weeks.get(monday) ?? 0) + steps);
    const goal = goalOn(day, goals);
    if (goal !== null && steps >= goal) goalDays.set(monday, (goalDays.get(monday) ?? 0) + 1);
    const month = `${day.slice(0, 7)}-01`;
    if (!months.has(month)) months.set(month, []);
    months.get(month)!.push(entry);
  }

  let metres: number | null = null;
  for (const day of days) if (day.metres !== null && day.date <= today) metres = (metres ?? 0) + day.metres;

  const week = highest(weeks);
  const long = [...months].filter(([, entries]) => entries.filter(([day, steps]) => day < today && steps > 0).length >= MONTH);
  const month = highest(new Map(long.map(([from, entries]) => [from, sumUp(entries, today).average!])));
  const most = highest(goalDays);
  const { total, best } = sumUp(all, today);
  return {
    first,
    day: best,
    week: week && { from: week[0], steps: week[1] },
    month: month && { from: month[0], average: month[1] },
    goalDays: most && { from: most[0], count: most[1] }, // the week with the most days with the goal
    steps: total,
    metres: metres === null ? null : Math.floor(metres),
  };
}

/**
 * The longest series there has been, counted as `streakOf` counts it: days with the goal, with no week of them having more than `rest`
 * days without. `from` and `to` are its first and last day with the goal.
 */
export function longestSeries({ days, today, goals, rest }: { days: Day[]; today: string; goals: Goal[]; rest: number }): { count: number; from: string; to: string } | null {
  if (!goals.length) return null;
  const steps = stepsByDay(days, today);
  const row: string[] = []; // the days with the goal since the series began
  let missed: number[] = []; // of this week: how long the row was at each day without it
  let start = 0; // where in the row the series of now begins
  let best: { count: number; from: string; to: string } | null = null;
  for (let day = mondayOf(goals[0].from); day <= today; day = addDays(day, 1)) {
    if (weekdayOf(day) === 0) missed = [];
    const goal = goalOn(day, goals)!;
    if ((steps.get(day) ?? 0) >= goal) {
      row.push(day);
      const count = row.length - start;
      if (count > (best?.count ?? 0)) best = { count, from: row[start], to: day };
    } else if (day !== today) {
      missed.push(row.length);
      // One too many in this week: the series begins anew after the first of them.
      if (missed.length > rest) start = missed.shift()!;
    }
  }
  return best;
}

/** The walk that went farthest, of two without a way to tell the one that lasted longest. */
export function longestWalk<W extends { metres: number; seconds: number }>(walks: W[]): W | null {
  return walks.reduce<W | null>((best, walk) => (!best || walk.metres > best.metres || (walk.metres === best.metres && walk.seconds > best.seconds) ? walk : best), null);
}
