import { stepsByDay } from './count';
import { addDays, daysFrom, mondayOf } from './day';
import { goalOn, type Goal } from './goal';
import { restedOf, type Asked } from './streak';

// rest: a past day without the goal that a rest day covers. open: one that nothing covers, never called missed. before: no goal held on it.
type DayState = 'reached' | 'rest' | 'open' | 'today' | 'future' | 'before';

function week(monday: string, today: string, steps: Map<string, number>, goals: Goal[], rest: number, rested: Set<string>) {
  const days = daysFrom(monday, addDays(monday, 6)).map((day): { day: string; state: DayState } => {
    if (day > today) return { day, state: 'future' };
    const goal = goalOn(day, goals);
    const reached = goal !== null && (steps.get(day) ?? 0) >= goal;
    return { day, state: reached ? 'reached' : day === today ? 'today' : goal === null ? 'before' : rested.has(day) ? 'rest' : 'open' };
  });
  const wanted = 7 - Math.min(5, Math.max(0, rest));
  const done = days.filter((d) => d.state === 'reached').length;
  return { days, wanted, done, full: done >= wanted };
}

/** The week of today, Monday to Sunday. */
export function weekOf(asked: Asked) {
  const { today, days, goals, rest } = asked;
  return week(mondayOf(today), today, stepsByDay(days, today), goals, rest, restedOf(asked));
}
