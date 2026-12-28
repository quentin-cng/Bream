// The walking plan: three walks a week for eight weeks. It never moves by the calendar: the next walk waits.
import { daysBetween } from './day';

export type Felt = 'easy' | 'good' | 'hard';
export type Level = 1 | 2 | 3;

/** A walk of the plan: its minutes, and how many of them brisk. small: the short one for a hard day. */
export type Session = { minutes: number; brisk: number; small?: true };

/** How a week of three walks goes on: once more, the next one, or the one after that. */
export type Next = 'again' | 'next' | 'further';

/** How far one is in it. */
export type Plan = {
  level: Level;
  week: number; // 0 to 7
  done: { day: string; walk: string; felt: Felt | null; small?: true }[]; // the walks of this week: the third ends it
  weeks: number; // whole weeks so far, repeated ones too
  since: string; // the day it was begun
  last: string | null; // the day of the last walk that counted
  walks: number; // all that counted since it was begun, and their time
  seconds: number;
  over: boolean; // the eight weeks are walked and what comes is not chosen yet
  stays: boolean; // it was chosen to stay with the walks of week 8
  asked: string | null; // the `last` for which the week before was taken once more
};

// For each level, week by week: minutes and brisk minutes of the two ordinary walks, then of the long one.
const TABLE: Record<Level, [number, number, number, number][]> = {
  1: [[10, 0, 12, 2], [10, 2, 15, 3], [12, 4, 15, 5], [15, 5, 20, 6], [15, 7, 20, 8], [20, 8, 25, 10], [20, 10, 25, 12], [25, 12, 30, 15]],
  2: [[15, 3, 20, 5], [15, 5, 20, 6], [20, 6, 25, 8], [20, 8, 25, 10], [25, 10, 30, 12], [25, 12, 35, 15], [30, 15, 40, 20], [30, 20, 45, 25]],
  3: [[25, 8, 30, 10], [25, 10, 35, 12], [30, 12, 40, 15], [30, 15, 40, 20], [35, 18, 45, 22], [40, 20, 50, 25], [40, 25, 55, 30], [45, 30, 60, 35]],
};

export const LAST = 7; // the eighth week
const ENOUGH = 0.9; // of a walk's time, for it to count
const AWAY = 14; // days: after more of them the week before is offered once more
const SMALL = { minutes: 10, least: 5, short: 12 }; // where the plan's own walk has `short` minutes or fewer, `least` are enough
const FELT: Felt[] = ['easy', 'good', 'hard'];

/** The two ordinary walks of a week, and its long one. */
export function weekWalks(level: Level, week: number): [ordinary: Session, long: Session] {
  const [minutes, brisk, long, longBrisk] = TABLE[level][week];
  return [{ minutes, brisk }, { minutes: long, brisk: longBrisk }];
}

/** The walk that waits: the third of a week is the long one. */
export const nextWalk = (plan: Plan): Session => weekWalks(plan.level, plan.week)[plan.done.length < 2 ? 0 : 1];

/** The short walk that may be taken for the one that waits, at most once in a week of the plan; null: it was taken. */
export function smallOf(plan: Plan): Session | null {
  if (plan.done.some((one) => one.small)) return null;
  return { minutes: nextWalk(plan).minutes <= SMALL.short ? SMALL.least : SMALL.minutes, brisk: 0, small: true };
}

/** By one's usual day; without one, the gentlest. */
export const levelOf = (typical: number | null): Level => (typical === null || typical < 4000 ? 1 : typical <= 7500 ? 2 : 3);

export const begun = (level: Level, today: string): Plan =>
  ({ level, week: 0, done: [], weeks: 0, since: today, last: null, walks: 0, seconds: 0, over: false, stays: false, asked: null });

/** Whether the first screen offers it: from the second day on, or at once to whoever came for what it is good for. */
export const offersPlan = ({ plan, seen, why, first }: { plan: Plan | null; seen: Record<string, string>; why: string[]; first: string }, today: string) =>
  !plan && !seen.plan && (today > first || why.some((one) => one === 'weight' || one === 'heart' || one === 'shape'));

/** Whether a walk of that day can count: at most one a day does. */
export const dueOn = (plan: Plan, day: string) => !plan.over && plan.last !== day;

export const timeWalked = (seconds: number, minutes: number) => seconds >= minutes * 60 * ENOUGH;

/** What is offered when a week of these three walks is over; null: the next one begins by itself. */
export function offerOf(felt: (Felt | null)[], week: number): 'again' | 'further' | null {
  if (felt.filter((one) => one === 'hard').length >= 2) return 'again';
  return felt.length === 3 && felt.every((one) => one === 'easy') && week + 2 <= LAST ? 'further' : null;
}

function endWeek(plan: Plan, how: Next): Plan {
  const week = plan.week + (how === 'again' ? 0 : how === 'further' ? 2 : 1);
  const after = { ...plan, done: [], weeks: plan.weeks + 1 };
  return week <= LAST ? { ...after, week } : { ...after, week: LAST, over: !plan.stays };
}

/**
 * The plan after a walk that was meant for it, of so many minutes. The same plan when that walk does not count: too short, or not the
 * first of its day, or a second short one of its week. A short one says nothing of how the plan is to go on: what was felt is not kept.
 * picked: what was chosen of what was offered at the end of a week.
 */
export function withWalk(plan: Plan, walk: { id: string; day: string; seconds: number; felt: Felt | null; small?: true }, minutes: number, picked?: Next): Plan {
  if (!dueOn(plan, walk.day) || !timeWalked(walk.seconds, minutes) || plan.done.some((one) => one.walk === walk.id)) return plan;
  if (walk.small && !smallOf(plan)) return plan;
  const done = [...plan.done, { day: walk.day, walk: walk.id, ...(walk.small ? { felt: null, small: walk.small } : { felt: walk.felt }) }];
  const counted = { ...plan, done, last: walk.day, walks: plan.walks + 1, seconds: plan.seconds + Math.floor(walk.seconds) };
  if (done.length < 3) return counted;
  return endWeek(counted, picked && picked === offerOf(done.map((one) => one.felt), plan.week) ? picked : 'next');
}

/** More than two weeks without a walk of it: the week before may be taken once more. It is asked once. */
export const beenAway = (plan: Plan, today: string) =>
  plan.week > 0 && !plan.over && plan.last !== null && plan.asked !== plan.last && daysBetween(plan.last, today) > AWAY;

export const weekBefore = (plan: Plan): Plan => ({ ...plan, week: plan.week - 1, done: [], asked: plan.last });

/** Another level: the week stays where it is. After the eight weeks it begins with the first. */
export const atLevel = (plan: Plan, level: Level): Plan =>
  (plan.over ? { ...plan, level, week: 0, done: [], over: false, stays: false } : { ...plan, level });

/** After the eight weeks: on with the walks of the last one, and it is not said again. */
export const staying = (plan: Plan): Plan => ({ ...plan, week: LAST, done: [], over: false, stays: true });

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What a save has of it; null when it is nothing of the kind. */
export function planOf(value: unknown): Plan | null {
  const plan = value as Plan;
  if (typeof plan !== 'object' || plan === null || ![1, 2, 3].includes(plan.level) || typeof plan.since !== 'string' || !DAY.test(plan.since)) return null;
  const done = (Array.isArray(plan.done) ? plan.done : [])
    .filter((walk) => typeof walk?.walk === 'string' && typeof walk.day === 'string' && DAY.test(walk.day))
    .map(({ small, felt, ...walk }) => (small === true
      ? { ...walk, felt: null, small }
      : { ...walk, felt: FELT.find((one) => one === felt) ?? null }))
    .slice(0, 3);
  const whole = (n: unknown, most: number) => (Number.isInteger(n) ? Math.max(0, Math.min(most, n as number)) : 0);
  const day = (text: unknown) => (typeof text === 'string' && DAY.test(text) ? text : null);
  const read = {
    ...plan, week: whole(plan.week, LAST), done, weeks: whole(plan.weeks, 10000),
    last: day(plan.last) ?? done.at(-1)?.day ?? null, walks: whole(plan.walks, 100000), seconds: whole(plan.seconds, 1e9),
    over: plan.over === true, stays: plan.stays === true, asked: day(plan.asked),
  };
  return done.length < 3 ? read : endWeek(read, 'next'); // a week of three is over
}
