// What there is to do today, as the first screen says it: the line under the green button, one's moment, and the one offer.
import { addDays, dayOf } from './day';
import { offersPlan, type Plan } from './plan';

const BEFORE = 30; // minutes before the time of the reminder that one's moment begins
const AFTER = 150; // and after it, how long it lasts

type Time = { hour: number; minute: number };
type Reminder = Time & { on: boolean };

/** From half an hour before the reminder that is on to two and a half hours after it, over midnight too. */
export function inMoment({ on, hour, minute }: Reminder, now: Date): boolean {
  const after = (now.getHours() * 60 + now.getMinutes() - (hour * 60 + minute) + 1440) % 1440;
  return on && (after <= AFTER || after >= 1440 - BEFORE);
}

/** What a time of the day is called. The four of the first start keep their names. */
export function partOf({ hour, minute }: Time): 'morning' | 'noon' | 'afternoon' | 'work' | 'evening' {
  const at = hour + minute / 60;
  if (at < 5 || at >= 19.5) return 'evening';
  if (at < 11) return 'morning';
  if (at < 14.5) return 'noon';
  return at < 17 ? 'afternoon' : 'work';
}

/**
 * The line under the green button, if any. walked: a walk of today is kept. reached: the goal of today is. A plan speaks of its own walk
 * only; without one there is a word in one's moment as long as neither has happened.
 */
export function lineOf({ plan, reminder, now, walked, reached }: { plan: Plan | null; reminder: Reminder; now: Date; walked: boolean; reached: boolean }) {
  const mine = inMoment(reminder, now);
  if (plan) {
    // The third walk of a week ends it: then none of the new one is done yet, and all three of this one are.
    if (plan.last === dayOf(now)) return { kind: 'done' as const, done: plan.done.length || 3 };
    return plan.over ? null : { kind: 'due' as const, week: plan.week + 1, nth: plan.done.length + 1, mine };
  }
  return mine && !walked && !reached ? { kind: 'moment' as const, part: partOf(reminder) } : null;
}

type Save = Parameters<typeof offersPlan>[0] & { reminder: Reminder };

/**
 * The one offer of the first screen, in this order: a goal (`goal`: one is to be proposed), the plan, and from the third day on the question
 * when one walks best, while no reminder is on. The last two only where the phone can do what they offer.
 */
export function offerOn(save: Save, today: string, { goal, walks, reminds }: { goal: boolean; walks: boolean; reminds: boolean }): 'goal' | 'plan' | 'moment' | null {
  if (goal) return 'goal';
  if (walks && offersPlan(save, today)) return 'plan';
  return reminds && !save.reminder.on && !save.seen.moment && today >= addDays(save.first, 2) ? 'moment' : null;
}
