// The one history of walking that all screens read, over a source, a shelf (where it is kept until the next start) and the app's state,
// all three handed in. history.ts is the one of the app.
import { addDays, dayOf, daysFrom, midnight } from '../rules/day';
import { emptyDay, emptyHours, isDay } from './shapes';
import type { Day, HealthSource, HealthStatus } from './source';

export type History = {
  status: HealthStatus | 'waiting'; // waiting: nothing was kept and Health has not answered yet, a moment in which nothing is said of it
  example: boolean;
  days: Day[]; // oldest first, none left out, the last one is today
  begins: string | null; // the first day that can be read
  at: number | null; // when Health last answered; null while only what was kept is shown
  whole: boolean; // no older day is still on its way: until then nothing is said of all time
};

export type Shelf = { read(): string | null; write(text: string): void };

type App = { addEventListener(type: 'change', listener: (state: string) => void): unknown };

export type Kept = { on: string; status: HealthStatus; begins: string | null; days: Day[] };

const YEAR = 400; // days that are asked for before all the older ones

const hasSteps = (days: Day[]) => days.some((day) => day.steps !== null);

/** What is known with what Health answered laid over it: every day from the oldest to today, none after it. */
export function merge(known: Day[], found: Day[], today: string): Day[] {
  const all = new Map<string, Day>();
  for (const day of [...known, ...found]) all.set(day.date, day);
  const first = [...all.keys()].reduce((a, b) => (a < b ? a : b), today);
  return daysFrom(first, today).map((date) => all.get(date) ?? emptyDay(date));
}

const AMOUNTS = ['steps', 'metres', 'floors', 'minutes', 'kcal'] as const;
const unchanged = (now: Day[], was: Day[]) =>
  now.length === was.length && now.every((day, i) => day.date === was[i].date && AMOUNTS.every((of) => day[of] === was[i][of]));

/** Today never goes back: a watch and a phone that settle which of them counted a walk, or a walk of the app that Health does not have yet, would
 *  make the number fall and climb again before one's eyes. Once the day is over Health's word counts. */
export function held(found: Day, shown: Day | undefined): Day {
  const day = { ...found };
  for (const of of AMOUNTS) if ((shown?.[of] ?? -1) > (day[of] ?? -1)) day[of] = shown![of];
  return day;
}

/** What to ask Health for, one after the other: today and five weeks, then the rest of 400 days, then all before. null: nothing there. */
export function stretchOf(part: 'recent' | 'year' | 'older', today: string, begins: string | null): [string, string] | null {
  if (part === 'recent') return [addDays(today, -34), today];
  if (part === 'year') return [addDays(today, 1 - YEAR), addDays(today, -35)];
  return begins !== null && begins <= addDays(today, -YEAR) ? [begins, addDays(today, -YEAR)] : null;
}

/** What may be shown of what was kept: older days always, a number of today only if it was kept today. */
export function shownKept(kept: Kept, today: string): Day[] {
  return merge([], kept.days.filter((day) => day.date < today || (day.date === today && kept.on === today)), today);
}

// A day of which only the steps are known is written as that number.
export function pack({ status, begins, days }: Pick<History, 'status' | 'begins' | 'days'>, today: string): string {
  const rows = days.map(({ steps, metres, floors, minutes, kcal }) =>
    metres === null && floors === null && minutes === null && kcal === null ? steps : [steps, metres, floors, minutes, kcal]);
  return JSON.stringify({ v: 1, on: today, status, begins, first: days[0].date, days: rows });
}

const number = (value: unknown): number | null => {
  if (value !== null && !(typeof value === 'number' && value >= 0)) throw new Error('not a number');
  return value;
};

/** null: nothing was kept, or it cannot be read. */
export function unpack(text: string | null): Kept | null {
  try {
    const { v, on, status, begins, first, days } = JSON.parse(text ?? 'null');
    if (v !== 1 || !isDay(on) || !isDay(first)) return null;
    return {
      on,
      status: status === 'asked' || status === 'none' ? status : 'new',
      begins: isDay(begins) ? begins : null,
      days: (days as unknown[]).map((row, i) => {
        const [steps, metres = null, floors = null, minutes = null, kcal = null] = Array.isArray(row) ? row : [row];
        return { date: addDays(first, i), steps: number(steps), metres: number(metres), floors: number(floors), minutes: number(minutes), kcal: number(kcal) };
      }),
    };
  } catch {
    return null;
  }
}

export function createHistory(source: HealthSource, shelf: Shelf, app: App) {
  const today = () => dayOf(new Date());
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  const hourly = new Map<string, (number | null)[]>();
  const unknown = emptyHours();
  const asking = new Map<string, boolean>(); // the days whose hours are out, and whether to ask once more
  let state: History;
  let started = false;
  let written = '';
  let running: Promise<void> | null = null;
  let again = false;
  let older = false; // the days before the last five weeks have come
  let stale = false; // and are to be asked for once more
  let poll: ReturnType<typeof setInterval> | undefined;

  function set(change: Partial<History>) {
    state = { ...state, ...change };
    const text = state.status === 'error' || state.status === 'waiting' ? written : pack(state, today());
    if (text !== written) {
      try { shelf.write(text); written = text; } catch (error) { console.warn('Bream could not keep its history', error); }
    }
    tell();
  }

  const hold = (day: Day): Day => (day.date === today() ? held(day, state.days.find(({ date }) => date === day.date)) : day);

  // At midnight a new day begins, empty, whether Health answers or not.
  function turn() {
    if (state.days[state.days.length - 1].date !== today()) set({ days: merge(state.days, [], today()) });
  }

  const atMidnight = () => setTimeout(() => { atMidnight(); void refresh(); }, midnight(addDays(today(), 1)).getTime() - Date.now() + 1000);

  function begin() {
    started = true;
    let kept: Kept | null = null;
    try { kept = unpack(shelf.read()); } catch (error) { console.warn('Bream could not read its history', error); }
    state = {
      status: kept?.status ?? 'waiting',
      example: source.example,
      days: kept ? shownKept(kept, today()) : [emptyDay(today())],
      begins: kept?.begins ?? null,
      at: null,
      whole: kept !== null && kept.begins !== null && kept.days[0].date <= kept.begins,
    };
    app.addEventListener('change', (next) => { if (next === 'active') void refresh(); });
    source.watch(() => { void refresh(); });
    atMidnight();
  }

  // A failure keeps what there is, and is told only when there is nothing.
  function failed() {
    if (state.at === null && !hasSteps(state.days)) set({ status: 'error', whole: true });
  }

  async function ask(part: 'recent' | 'year' | 'older') {
    const stretch = stretchOf(part, today(), state.begins);
    if (!stretch) return;
    const found = await source.days(...stretch);
    const days = merge(state.days, found.map(hold), today());
    // The same days as before stay the same list: nothing that was worked out from it is worked out again.
    set({ status: 'asked', days: unchanged(days, state.days) ? state.days : days, at: Date.now(), whole: state.whole && state.status === 'asked' });
  }

  async function round() {
    try {
      const status = await source.status();
      if (status === 'error') return failed();
      if (status !== 'asked') {
        older = false;
        return set({ status, whole: true });
      }
      await ask('recent');
      if (older && !stale) return;
      stale = false;
      await ask('year');
      set({ begins: await source.begins() });
      await ask('older');
      older = hasSteps(state.days); // nothing at all may mean that reading is not allowed yet: ask again next time
      if (!state.whole) set({ whole: true });
    } catch (error) {
      console.warn('Bream could not read the walking history', error);
      failed();
    }
  }

  /** Asks Health again. While it is being asked nothing is sent beside it: one more round follows. */
  function refresh(): Promise<void> {
    if (!started) begin();
    turn();
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          await round();
        } while (again);
      } finally {
        running = null;
      }
    })();
    return running;
  }

  const get = (): History => {
    if (!started) void refresh();
    return state;
  };

  return {
    get,
    refresh,

    /** After Health was asked again: more may be read than before, older days too. */
    anew() {
      stale = true;
      return refresh();
    },

    subscribe(listener: () => void) {
      get();
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },

    /** Today, as it was just read for someone else, who gets it back as it is shown. It is written down with the next round. */
    learn(read: Day): Day {
      if (get().status !== 'asked' || read.date !== today()) return read;
      const day = hold(read);
      const days = merge(state.days, [day], today());
      if (unchanged(days, state.days)) return day;
      state = { ...state, days };
      tell();
      return day;
    },

    /** Nothing that was kept stays, neither here nor for the next start. What may be read is read anew. */
    erase() {
      get();
      try { shelf.write(''); } catch (error) { console.warn('Bream could not erase its history', error); }
      written = '';
      older = false;
      hourly.clear();
      state = { ...state, status: 'waiting', days: [emptyDay(today())], begins: null, at: null, whole: false };
      tell();
      void refresh();
    },

    /** While a paper place is open: ask every 15 seconds. */
    watchWhile(open: boolean) {
      clearInterval(poll);
      poll = open ? setInterval(() => { void refresh(); }, 15_000) : undefined;
    },

    /** The hours of a day as far as they are known: 24 of them. */
    hours: (day: string) => hourly.get(day) ?? unknown,

    async askHours(day: string) {
      if (get().status !== 'asked') return;
      if (asking.has(day)) {
        asking.set(day, true);
        return;
      }
      do {
        asking.set(day, false);
        try {
          hourly.set(day, await source.hours(day));
          tell();
        } catch (error) {
          console.warn('Bream could not read the hours of a day', error);
        }
      } while (asking.get(day));
      asking.delete(day);
    },
  };
}
