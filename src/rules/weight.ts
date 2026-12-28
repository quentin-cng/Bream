// The weight (docs/design/2026-12-26-app/study/weight.md): a trend instead of the ups and downs of a scale, a small first aim and what it may
// never go under, and how long it could take. Weights in kilograms, heights in centimetres.
import type { Day, Weight } from '../health/source';
import { kcalOf } from '../walk/facts';
import { addDays, dayOf, daysBetween, firstOfMonth } from './day';

/** The trend as it stands after a day with a weighing. */
export type Point = { day: string; kg: number };

const SMOOTH = 0.9; // of the old trend that stays, for every day since the last weighing (The Hacker’s Diet)

/** The trend over weighings that are given oldest first. Of several on one day the last counts: it may be a correction. */
export function trendOf(weighings: Weight[]): Point[] {
  const days = new Map(weighings.map(({ at, kg }) => [dayOf(new Date(at)), kg]));
  const points: Point[] = [];
  for (const [day, kg] of days) {
    const before = points[points.length - 1];
    points.push({ day, kg: before ? before.kg + (1 - SMOOTH ** daysBetween(before.day, day)) * (kg - before.kg) : kg });
  }
  return points;
}

/** How the trend changed since a day, or since it began if that was later; null when there was no weighing after that. */
export function changeSince(points: Point[], day: string): number | null {
  const last = points[points.length - 1];
  const then = [...points].reverse().find((point) => point.day <= day) ?? points[0];
  return !last || then === last ? null : last.kg - then.kg;
}

/** The trend in words. Under half a kilo it is not said to move. */
export const moves = (change: number) => (Math.abs(change) < 0.5 ? 'flat' : change < 0 ? 'down' : 'up');

/** Worth one question before it is kept: more than 5 kg from a trend that is no more than a week old. */
export function farFromTrend(points: Point[], kg: number, today: string): boolean {
  const last = points[points.length - 1];
  return Boolean(last) && daysBetween(last.day, today) <= 7 && Math.abs(kg - last.kg) > 5;
}

/** Is someone born in that year an adult today? null: they turn 18 in this very year, so they have to be asked. */
export function adult(born: number, today: string): boolean | null {
  const age = Number(today.slice(0, 4)) - born;
  return age === 18 ? null : age > 18;
}

const LEAST_BMI = 18.5;
const ROOM = 1; // nearer than this to the limit no aim is offered

/** The lowest aim there can be for a height, on the half kilo above. */
export const leastAim = (cm: number) => Math.ceil(LEAST_BMI * (cm / 100) ** 2 * 2) / 2;

/** The aims that can be chosen under a trend, and the one that is proposed: 5 % below. null: the weight is low enough for the height. */
export function aimsUnder(trend: number, cm: number): { least: number; most: number; proposed: number } | null {
  const least = leastAim(cm);
  if (trend - least < ROOM) return null;
  const most = Math.floor((trend - 0.5) * 2) / 2;
  return { least, most, proposed: Math.min(most, Math.max(least, Math.round(trend * 0.95 * 2) / 2)) };
}

/** May « 5 % de moins fait déjà du bien » be said? Not where 5 % under the trend is already under what the height allows. */
export const fiveFits = (trend: number, cm: number) => trend * 0.95 >= leastAim(cm);

/** Is the trend there, as it is written: with one decimal. */
export const reached = (trend: number, aim: number) => Math.round(trend * 10) / 10 <= aim;

const written = (kg: number) => Math.round(kg * 10) / 10;

/**
 * The way to an aim: where the trend was on the day it was chosen (the last point up to then, else the first) and which day that point is of,
 * how far it has moved since
 * and what is left, each kilo with one decimal and reckoned from each other as written, so that they add up on the screen. since: null while
 * nothing was weighed after the start. `points` has at least one.
 */
export function wayTo(points: Point[], aim: number, chosen?: string | null): { start: number; day: string; since: number | null; left: number } {
  const from = [...points].reverse().find(({ day }) => chosen && day <= chosen) ?? points[0];
  const last = points[points.length - 1];
  const [start, now] = [written(from.kg), written(last.kg)];
  return { start, day: from.day, since: from === last ? null : written(now - start), left: written(now - aim) };
}

/** How much of the way from where the trend was when the aim was chosen, 0 to 1. */
export const share = (start: number, trend: number, aim: number) =>
  start > aim ? Math.max(0, Math.min(1, (start - trend) / (start - aim))) : 0;

/**
 * The weeks to an aim at the pace of the trend over the last four, as a range. null unless there are 6 days with a weighing there, 14 days
 * apart or more, and the trend falls: by 0,1 to 0,5 kg a week, and within a year of the aim.
 */
export function weeksTo(points: Point[], aim: number, today: string): [number, number] | null {
  const recent = points.filter(({ day }) => day >= addDays(today, -28) && day <= today);
  if (recent.length < 6) return null;
  const [first, last] = [recent[0], recent[recent.length - 1]];
  const days = daysBetween(first.day, last.day);
  if (days < 14) return null;
  const pace = ((first.kg - last.kg) / days) * 7; // kilos a week, downwards
  const left = last.kg - aim;
  if (pace < 0.1 || pace > 0.5 || left <= 0 || left / pace > 52) return null;
  const low = Math.max(1, Math.floor((left / pace) * 0.8), Math.ceil(left / 0.5));
  return [low, Math.max(low + 1, Math.ceil((left / pace) * 1.25))];
}

const ORDINARY = 1.3; // metres a second, 4,7 km/h

/**
 * The energy of moving this month, to the nearest 10 kcal: as Health counted it (`counted`), so that it is the one Progrès shows; where it
 * counts none, what the month's distance takes above resting, walked at an ordinary speed. null with nothing to see.
 */
export function monthEnergy(days: Day[], today: string, kilos: number | null): { kcal: number; counted: boolean } | null {
  const month = days.filter(({ date }) => date >= firstOfMonth(today) && date <= today);
  const sum = (of: 'kcal' | 'metres') => month.reduce((all, day) => all + (day[of] ?? 0), 0);
  const counted = sum('kcal');
  const metres = sum('metres');
  const kcal = Math.round((counted || (kilos === null ? 0 : kcalOf(metres, metres / ORDINARY, kilos))) / 10) * 10;
  return kcal ? { kcal, counted: counted > 0 } : null;
}
