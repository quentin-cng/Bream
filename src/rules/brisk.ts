import type { Day } from '../health/source';
import { addDays, dayOf, mondayOf } from './day';

export const ENOUGH = 150; // minutes a week, what is advised to adults
export const BRISK = 100; // steps a minute from which walking is brisk

/** The brisk minutes seen of a walk that goes: up to which second of it they are judged, and the steps at that second. */
type Watched = { minutes: number; second: number; steps: number };

export const UNSEEN: Watched = { minutes: 0, second: 0, steps: 0 };

/**
 * Takes a moment of the walk in: each whole minute since the last one is judged by its steps. A stretch nobody watched (the app was away)
 * is judged as one: all its minutes when it was brisk on the whole, else none.
 */
export function watched(seen: Watched, second: number, steps: number): Watched {
  const minutes = Math.floor((second - seen.second) / 60);
  if (minutes < 1) return seen;
  const walked = ((steps - seen.steps) * minutes * 60) / (second - seen.second);
  return { minutes: seen.minutes + (Math.round(walked) >= minutes * BRISK ? minutes : 0), second: seen.second + minutes * 60, steps: seen.steps + walked };
}

/**
 * The brisk minutes of this week, from Monday to today. Of each day the greater of what Health calls exercise and what the walks of the app
 * had: a watch counts those walks too, so they are never added up.
 */
export function briskWeek({ today, days, walks }: { today: string; days: Day[]; walks: { start: number; brisk?: number | null }[] }): number {
  const known = new Map(days.map((day) => [day.date, day.minutes ?? 0]));
  let all = 0;
  for (let day = mondayOf(today); day <= today; day = addDays(day, 1)) {
    const walked = walks.filter(({ start }) => dayOf(new Date(start)) === day).reduce((sum, walk) => sum + (walk.brisk ?? 0), 0);
    all += Math.max(known.get(day) ?? 0, walked);
  }
  return Math.floor(all);
}
