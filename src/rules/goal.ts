import type { Day } from '../health/source';
import { addDays, mondayOf, weekdayOf } from './day';

/** A goal and the day from which it holds; the newest stands last. */
export type Goal = { from: string; steps: number };

const LEAST = 500;
const MOST = 40000;

/** The median of the whole days of the last 28 that have at least 100 steps; fewer than 7 of them say nothing yet. */
export function typicalDay(days: Day[], today: string): number | null {
  const first = addDays(today, -28);
  const walked: number[] = [];
  for (const { date, steps } of days) if (date >= first && date < today && steps !== null && steps >= 100) walked.push(Math.floor(steps));
  if (walked.length < 7) return null;
  walked.sort((a, b) => a - b);
  const half = walked.length >> 1;
  return walked.length % 2 ? walked[half] : Math.floor((walked[half - 1] + walked[half]) / 2);
}

const stepOf = (goal: number) => (goal < 5000 ? 250 : 500);

/** A little above the typical day, less so the more one walks already: up to 10 000 it leads, from there on it only keeps. */
export function proposeGoal(typical: number): number {
  const percent = typical < 5000 ? 115 : typical < 7500 ? 110 : 105;
  const goal = typical < 10000 ? Math.min(10000, (typical * percent) / 100) : typical;
  const step = stepOf(goal);
  return Math.min(MOST, Math.max(LEAST, Math.round(goal / step) * step));
}

/** The first goal holds from the Monday of its week on, so that nobody begins with an empty week. */
export function goalOn(day: string, goals: Goal[]): number | null {
  for (let i = goals.length - 1; i >= 0; i--) if (goals[i].from <= day) return goals[i].steps;
  return goals.length && day >= mondayOf(goals[0].from) ? goals[0].steps : null;
}

/**
 * Whether to offer the proposal: at the start, then on a Monday when it is a step or more away from the goal that holds, and from what
 * was offered the last time, so that nobody is asked twice about the same walking.
 */
export function shouldPropose({ days, today, goals, lastAsked }: { days: Day[]; today: string; goals: Goal[]; lastAsked?: string | null }): boolean {
  const typical = typicalDay(days, today);
  if (typical === null) return false;
  const held = goalOn(today, goals);
  if (held === null && !lastAsked) return true;
  if (weekdayOf(today) !== 0) return false;
  const offer = proposeGoal(typical);
  const moved = (from: number) => Math.abs(offer - from) >= stepOf(Math.min(offer, from));
  if (held !== null && !moved(held)) return false;
  const before = lastAsked ? typicalDay(days, lastAsked) : null;
  return before === null || moved(proposeGoal(before));
}

/** null: no goal held on that day, or nothing is to be seen of it. Neither is a miss. */
export function reached(day: Day, goals: Goal[]): boolean | null {
  const goal = goalOn(day.date, goals);
  return goal === null || day.steps === null ? null : Math.floor(day.steps) >= goal;
}

/** What a walker writes, as a goal that can be kept. */
export function cleanGoal(n: number): number {
  return Math.min(MOST, Math.max(LEAST, Math.round(n / 50) * 50)) || LEAST;
}
