// Somebody opens the app or comes back to it: the steps that came in since the last look, told once, and a welcome after some days away. Over
// the app's save, the island, the phone's steps and the app's state, all handed in. arrival.ts is the one of the app.
import type { Save } from '../keep/save';
import { dayOf, daysBetween } from '../rules/day';
import { waiting } from '../rules/waiting';
import type { IslandState } from './messages';

export type Arrival = {
  steps: number; // since the last look; 0: none, too few to speak of, or told already
  back: number | null; // for whoever was away for days: the steps of that time, 0 as long as they are not known
};
const NONE: Arrival = { steps: 0, back: null };

const FEW = 50;
const BREAK = 10 * 60000; // to look away for less is not to be away
const DAYS = 3; // whole ones without the app

export function createArrival({ keep, book, since, app, now = Date.now }: {
  keep: { get(): Save; set(change: Partial<Save>): void; subscribe(listener: () => void): unknown };
  book(): IslandState['book']; // the island's step book as it is now
  since(moment: number): Promise<number | null>;
  app: { addEventListener(type: 'change', listener: (state: string) => void): unknown };
  now?(): number;
}) {
  let state = NONE;
  let left: { at: number; book: IslandState['book'] } | null = null; // as it was when the app was last put away in this run
  let front = true;
  let turn = 0;
  const listeners = new Set<() => void>();
  const set = (next: Arrival) => {
    if (next.steps === state.steps && next.back === state.back) return;
    state = next;
    listeners.forEach((listener) => listener());
  };
  const mark = () => {
    const today = dayOf(new Date(now()));
    if (keep.get().opened !== today) keep.set({ opened: today });
  };

  const look = async () => {
    const mine = ++turn;
    const { opened, hello } = keep.get();
    const was = left ? left.book : book();
    mark();
    if (left && now() - left.at < BREAK) return;
    const long = hello !== null && opened !== null && daysBetween(opened, dayOf(new Date(now()))) > DAYS;
    set({ steps: 0, back: long ? 0 : null }); // at once: nothing on the screen moves later to make room for it
    if (hello === null) return; // the first start tells its own story
    const total = was ? await since(was.since).catch(() => null) : null;
    if (mine !== turn) return; // put away again meanwhile
    const steps = waiting({ total, book: was, bank: 0, canTake: false });
    set({ steps: steps < FEW ? 0 : steps, back: long ? steps : null });
  };

  app.addEventListener('change', (next) => {
    if ((next === 'active') === front) return;
    front = !front;
    if (front) { void look(); return; }
    turn += 1;
    mark(); // over midnight too
    left = { at: now(), book: book() };
  });
  keep.subscribe(() => { if (keep.get().opened === null) set(NONE); }); // « Tout effacer »
  void look();

  return {
    get: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** They were read. */
    told: () => set({ ...state, steps: 0 }),
  };
}
