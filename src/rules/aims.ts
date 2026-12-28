import type { Session } from './plan';

/** Where a walk can end: the plan's next walk done, a drawing painted, the goal of the day reached, a round number of steps, or wherever one likes. */
export type Aim = { kind: 'piece' | 'goal' | 'count'; steps: number } | { kind: 'free'; steps: null } | ({ kind: 'plan'; steps: null } & Session);

/** The steps still missing on the drawing and to the goal of the day; null: there is none. */
type Left = { missing: number | null; toGoal: number | null };

export const COUNTS = [1000, 2000, 3000, 5000];
const FAR = 12000; // steps: further than that is not this walk's
const NEAR = 4000; // what most would take on at once
const A_MINUTE = 100; // steps

/**
 * What there is to choose from, in this order, a walk wherever one likes always last; and which one stands chosen: the plan's walk, else
 * the drawing when it is near, then the goal, else the last.
 */
export function aimsOf({ missing, toGoal, plan }: Left & { plan?: Session | null }): { offers: Aim[]; first: Aim } {
  const offers: Aim[] = plan ? [{ kind: 'plan', steps: null, ...plan }] : [];
  if (missing !== null && missing > 0 && missing <= FAR) offers.push({ kind: 'piece', steps: missing });
  if (toGoal !== null && toGoal > 0 && toGoal <= FAR) offers.push({ kind: 'goal', steps: toGoal });
  offers.push({ kind: 'free', steps: null });
  return { offers, first: offers.find(({ steps }) => steps === null || steps <= NEAR)! };
}

/** About how many steps a walk of so many minutes is. */
export const stepsIn = (minutes: number) => Math.floor(minutes) * A_MINUTE;

/** What a walk to there brings besides what it is for: the goal of the day, the drawing's end. As many steps as are missing are enough. */
export function alsoOf(aim: Aim, { missing, toGoal }: Left): { goal: boolean; piece: boolean } {
  const far = aim.kind === 'plan' ? stepsIn(aim.minutes) : aim.steps ?? 0;
  const within = (left: number | null) => left !== null && left > 0 && left <= far;
  return { goal: aim.kind !== 'goal' && within(toGoal), piece: aim.kind !== 'piece' && within(missing) };
}
