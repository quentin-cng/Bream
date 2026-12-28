// The news of a walk that is over, the best first. Which of them holds is decided here; how each is said is in words.ts.
import { longestWalk } from './records';

export type News = 'over' | 'week' | 'painted' | 'first' | 'goal' | 'plan' | 'aim' | 'longest' | 'colour' | 'kept' | 'time';
/** What stands under the best one: the next that holds, or one of the two that only ever come second. */
export type Under = News | 'moved' | 'soon';

/** Steps: so few missing are said to be on their way. */
export const NEAR = 500;
const MORE = 3; // brisk minutes above those a walk of the plan asked for, from which this is said

/** The brisk minutes of a walk of the plan against those it asked for. */
export const againstPlan = (minutes: number, asked: number) => (minutes >= asked + MORE ? 'more' : minutes >= asked ? 'enough' : 'fewer');

type Told = {
  walk: { metres: number; seconds: number; steps: number | null };
  others: { metres: number; seconds: number }[]; // the walks kept before this one
  plan: { nth: number; over: boolean } | null; // it counts for the plan, as which walk of its week; over: the eight weeks end with it
  drawing: { whole: boolean; missing: number } | null; // the one it painted (brought.ts)
  moved: boolean; // somebody moves into it
  reserve: number; // steps no drawing can take
  aim: { steps: number | null; piece: string | null; base: number } | null; // as the walk began
  goal: number | null;
  today: number;
};

export function news({ walk, others, plan, drawing, moved, reserve, aim, goal, today }: Told): { head: News; under: Under | null } {
  const stepped = walk.steps !== null && walk.steps > 0;
  const holds: [News, boolean][] = [
    ['over', plan?.over === true],
    ['week', plan?.nth === 3],
    ['painted', drawing?.whole === true],
    ['first', others.length === 0],
    ['goal', goal !== null && aim !== null && aim.base < goal && today >= goal],
    ['plan', plan !== null && plan.nth < 3],
    // A walk that was to finish a drawing had no number of its own.
    ['aim', aim !== null && aim.steps !== null && aim.piece === null && walk.steps !== null && walk.steps >= aim.steps],
    ['longest', others.length >= 3 && longestWalk<Told['others'][number]>([...others, walk]) === walk],
    ['colour', stepped && drawing !== null && !drawing.whole],
    ['kept', stepped && drawing === null && reserve > 0],
    ['time', walk.steps === null],
  ];
  const [head = 'time', next = null] = holds.filter(([, is]) => is).map(([key]) => key);
  if (head === 'painted' && moved) return { head, under: 'moved' };
  if (next === null && drawing && !drawing.whole && drawing.missing <= NEAR) return { head, under: 'soon' };
  return { head, under: next };
}
