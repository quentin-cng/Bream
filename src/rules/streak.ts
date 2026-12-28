import type { Day } from '../health/source';
import { stepsByDay } from './count';
import { addDays, mondayOf } from './day';
import { goalOn, type Goal } from './goal';

export type Asked = { today: string; days: Day[]; goals: Goal[]; rest: number };

/**
 * Every day back from today while there was a goal. Each week, Monday to Sunday, may have `rest` days without it, seen from today: those are
 * covered by a rest day (`rest`), one more is not (`over`). A today without the goal is not over.
 */
function* back({ today, days, goals, rest }: Asked) {
  const steps = stepsByDay(days, today);
  let missed = 0;
  for (let day = today, week = mondayOf(today); ; day = addDays(day, -1)) {
    const goal = goalOn(day, goals);
    if (goal === null) return;
    if (mondayOf(day) !== week) { week = mondayOf(day); missed = 0; }
    const is = (steps.get(day) ?? 0) >= goal ? 'reached' : day === today ? 'today' : ++missed > rest ? 'over' : 'rest';
    yield { day, week, is };
  }
}

/** The series: on how many days the goal was reached, counted back from today, as far as the first day that nothing covers. */
export function streakOf(asked: Asked): number {
  let row = 0;
  for (const { is } of back(asked)) {
    if (is === 'over') break;
    if (is === 'reached') row += 1;
  }
  return row;
}

/** The past days of this week that a rest day covers: the ones the series passes over. */
export function restedOf(asked: Asked): Set<string> {
  const monday = mondayOf(asked.today);
  const rested = new Set<string>();
  for (const { day, week, is } of back(asked)) {
    if (week !== monday) break;
    if (is === 'rest') rested.add(day);
  }
  return rested;
}
