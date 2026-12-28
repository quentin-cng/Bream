// The small challenge of the week and the find it brings (docs/design/2026-12-26-app/PLAN.md, section 14). Which one it is and how much it
// asks come from what was known before its Monday, so it never moves during its week and can be worked out again for any week since.
import type { Day } from '../health/source';
import { stepsByDay } from './count';
import { addDays, dayOf, daysBetween, daysFrom, mondayOf, weekdayOf } from './day';
import { nextFind } from './finds';
import { goalOn, typicalDay, type Goal } from './goal';

// In the order in which they take turns.
const KINDS = ['pas', 'jour', 'etages', 'km', 'minutes', 'fin', 'balade'] as const;
/** trois: the goal on three days, in any order. It is asked in the first week only and takes no turn after it. */
export type ChallengeKind = (typeof KINDS)[number] | 'trois';

/** target and have are steps (pas, jour), floors, metres (km), minutes (minutes, balade: of one walk) or flags (trois, fin). */
type Challenge = { week: string; kind: ChallengeKind; target: number; have: number; share: number; done: string | null };

export type Asked = {
  today: string;
  days: Day[];
  goals: Goal[];
  first: string; // the day of the first start of the app
  walks: { start: number; seconds: number }[];
  can: { walks: boolean }; // walks can be recorded here
};

const WALK = 20; // minutes
const AGO = 4; // weeks before a Monday that say what a usual one is, and that are looked back at so that no kind comes twice

const middle = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** The middle one of the whole weeks before: a week of illness pulls it down, one great week does not lift it. A week without steps was not seen. */
function middleWeek(days: Day[], monday: string, of: 'floors' | 'metres' | 'minutes'): number {
  const sums: number[] = [];
  for (let back = 1; back <= AGO; back++) {
    const from = addDays(monday, -7 * back);
    const to = addDays(from, 6);
    const week = days.filter((day) => day.date >= from && day.date <= to);
    if (week.some((day) => day.steps)) sums.push(week.reduce((sum, day) => sum + (day[of] ?? 0), 0));
  }
  return sums.length ? middle(sums) : 0;
}

const rounded = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);

/** What can be asked in the week of `monday`, each with how much. What cannot be done is not there. */
function targets(monday: string, { days, goals, first, can }: Asked): [ChallengeKind, number][] {
  // Three flags still fit into a first week that begins by Thursday, one on the weekend fits into any.
  if (monday <= mondayOf(first)) return goals.length ? [weekdayOf(first) <= 3 ? ['trois', 3] : ['fin', 1]] : [];
  const typical = typicalDay(days, monday);
  const floors = middleWeek(days, monday, 'floors');
  const metres = middleWeek(days, monday, 'metres');
  const minutes = middleWeek(days, monday, 'minutes');
  const flags = goals.some((goal) => goal.from < monday);
  const all: Record<(typeof KINDS)[number], number | null> = {
    pas: typical && rounded(typical * 7 * 1.05, 1000), // seven usual days and a little: walking as always, once a bit further
    jour: typical && rounded(typical * 1.5, 500), // one long outing, which a free day has room for
    etages: floors >= 1 ? rounded(floors * 1.1, 1) : null, // a tenth more stairs than usual: a flight or two
    km: metres > 0 ? rounded(metres * 1.05, 500) : null, // the same little more as the steps: it is the same walking
    // 150 is what is advised for a week: never more is asked, and whoever is there already is asked something else.
    minutes: minutes > 0 && minutes < 150 ? Math.min(150, rounded(minutes * 1.1, 5)) : null,
    fin: flags ? 1 : null, // one flag when there is time for it
    balade: can.walks ? WALK : null, // long enough to get somewhere, short enough for any day
  };
  return KINDS.flatMap((kind): [ChallengeKind, number][] => (all[kind] === null ? [] : [[kind, all[kind]]]));
}

/** They take turns by the number of the week. When what can be done changes, the turn could fall on last week's: then another one. */
function turnOf(monday: string, asked: Asked, back = AGO): [ChallengeKind, number] | null {
  const open = targets(monday, asked);
  if (!open.length) return null;
  const n = daysBetween('1970-01-05', monday) / 7; // a Monday
  const turn = open[n % open.length];
  if (!back || monday <= mondayOf(asked.first) || turn[0] !== turnOf(addDays(monday, -7), asked, back - 1)?.[0]) return turn;
  return open[(n + (open.length > 2 ? 2 : 1)) % open.length];
}

/** The challenge of the week of `today` as far as it has come. null: before the first week, or nothing can be asked. */
export function challengeOf(asked: Asked): Challenge | null {
  const { today, goals, first, walks } = asked;
  const monday = mondayOf(today);
  if (monday < mondayOf(first)) return null;
  const from = addDays(monday, -7 * 2 * AGO);
  const days = asked.days.filter((day) => day.date >= from && day.date <= today);
  const turn = turnOf(monday, { ...asked, days });
  if (!turn) return null;
  const [kind, target] = turn;

  const byDay = new Map(days.map((day) => [day.date, day]));
  const steps = stepsByDay(days, today);
  const share = (day: string) => {
    const goal = goalOn(day, goals);
    return goal ? (steps.get(day) ?? 0) / goal : 0;
  };
  const longest = (day: string) => Math.max(0, ...walks.filter((walk) => dayOf(new Date(walk.start)) === day).map((walk) => walk.seconds / 60));

  let sum = 0;
  let near = 0; // of the weekend's flag
  let done: string | null = null;
  for (const day of daysFrom(monday, today < addDays(monday, 6) ? today : addDays(monday, 6))) {
    if (kind === 'pas') sum += steps.get(day) ?? 0;
    else if (kind === 'jour') sum = Math.max(sum, steps.get(day) ?? 0);
    else if (kind === 'etages') sum += byDay.get(day)?.floors ?? 0;
    else if (kind === 'km') sum += byDay.get(day)?.metres ?? 0;
    else if (kind === 'minutes') sum += byDay.get(day)?.minutes ?? 0;
    else if (kind === 'balade') sum = Math.max(sum, longest(day));
    else if (kind === 'trois') sum += share(day) >= 1 ? 1 : 0;
    else if (weekdayOf(day) >= 5) {
      near = Math.max(near, share(day));
      if (share(day) >= 1) sum = 1;
    }
    if (!done && sum >= target) done = day;
  }
  const have = Math.floor(sum);
  return { week: monday, kind, target, have, share: Math.min(1, kind === 'fin' ? near : have / target), done };
}

type Found = { id: string; day: string };

const BACK = 44; // weeks: as far as Health's days are still whole here (400)

/**
 * The finds to keep, when the history shows a challenge as done that has brought none yet: one a week, the day it was done. null when
 * there is nothing new. What is kept is never taken back, also when Health later lowers a number.
 */
export function newFinds({ found, ...asked }: Asked & { found: Found[] }): Found[] | null {
  const present = mondayOf(asked.today);
  const earliest = addDays(present, -7 * BACK);
  let all = found;
  for (let monday = mondayOf(asked.first) > earliest ? mondayOf(asked.first) : earliest; monday <= present; monday = addDays(monday, 7)) {
    const sunday = addDays(monday, 6);
    if (all.some((find) => find.day >= monday && find.day <= sunday)) continue;
    const done = challengeOf({ ...asked, today: sunday < asked.today ? sunday : asked.today })?.done;
    // Past the last of the finds a done week is still written down: it is counted.
    if (done) all = [...all, { id: nextFind(all, monday)?.id ?? 'defi', day: done }];
  }
  return all === found ? null : [...all].sort((a, b) => a.day.localeCompare(b.day));
}
