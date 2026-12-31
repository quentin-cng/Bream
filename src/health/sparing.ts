// Health Connect answers an app only so often: on the phones of today 1000 readings in a quarter of an hour and 5000 a day, one for each kind
// of number (Android's own settings, « RateLimiter »; an older one allows twice that). After that it refuses all of them for a while. Yet the
// island and the screens ask again and again whether there is something new. So what it said is kept, and most of the time only one number is
// asked for: the steps of today. While that one stays the same, so does the rest.
import { dayOf, midnight } from '../rules/day';
import type { HealthSource } from './source';

const LOOK = 15_000; // ms: today's steps are asked for no more often
const SHORT = 30_000; // so long an answer is good, whatever is walked meanwhile
const LONG = 5 * 60_000; // and no longer than that: an older day, or another number, may have changed without a step of today
const LOST = 15_000; // an answer that has not come by then is asked for again

type App = { addEventListener(type: 'change', listener: (state: string) => void): unknown };
type Kept = { at: number; there: boolean; answer: Promise<unknown> };

export function sparing(health: HealthSource, app: App): HealthSource {
  let day = '';
  let began = 0; // when the answers that are kept began to be asked for
  let kept = new Map<string, Kept>();
  let steps: number | null | undefined; // of today, as they were then; undefined: not known
  let look: Kept | null = null;

  const stepsOf = (today: string) => health.since(midnight(today).getTime());

  function anew(now = 0, known?: number | null) {
    day = now ? dayOf(new Date(now)) : '';
    began = now;
    kept = new Map();
    steps = known;
    look = null;
  }

  function held(answer: Promise<unknown>, at: number): Kept {
    const one: Kept = { at, there: false, answer };
    answer.then(() => { one.there = true; }, () => {});
    return one;
  }
  const good = (one: Kept, now: number) => one.there || now - one.at < LOST;

  // Whether what is kept still holds, or all of it is to be asked for once more.
  async function turn(): Promise<void> {
    const now = Date.now();
    const today = dayOf(new Date(now));
    if (day !== today || now < began || now - began >= LONG) {
      anew(now);
      const mine = kept;
      stepsOf(today).then((told) => { if (kept === mine) steps = told; }, () => {});
      return;
    }
    if (now - began < SHORT) return;
    if (!look || now - look.at >= LOOK || !good(look, now)) {
      const mine = kept;
      look = held(stepsOf(today).then((told) => { if (kept === mine && told !== steps) anew(now, told); }), now);
    }
    await look.answer.catch(() => {}); // refused: what is kept is better than nothing
  }

  async function ask<T>(name: string, read: () => Promise<T>): Promise<T> {
    await turn();
    const now = Date.now();
    const mine = kept;
    let one = mine.get(name);
    if (!one || !good(one, now)) {
      one = held(read(), now);
      mine.set(name, one);
      const asked = one;
      asked.answer.catch(() => { if (mine.get(name) === asked) mine.delete(name); });
    }
    return one.answer as Promise<T>;
  }

  // Whoever comes to the app wants to see what was walked. This is heard before all others hear it: they ask anew then.
  app.addEventListener('change', (state) => { if (state === 'active') anew(); });

  return {
    ...health,
    connect: () => health.connect().finally(() => anew()), // more may be read than before
    since: (moment) => ask(`since ${moment}`, () => health.since(moment)),
    days: (from, to) => ask(`days ${from} ${to}`, () => health.days(from, to)),
    hours: (of) => ask(`hours ${of}`, () => health.hours(of)),
    begins: () => ask('begins', () => health.begins()),
  };
}
