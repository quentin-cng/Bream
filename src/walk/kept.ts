// The walks that are kept: read, repaired, thinned and written as one JSON text, over whatever the platform keeps files in. No React
// and no phone here. A broken entry goes alone; a file that is broken as a whole gives way to the one of the last start.
import type { Disk } from '../keep/store';
import { dayOf } from '../rules/day';
import type { Session } from '../rules/plan';
import type { Point, Walk } from './walker';

export type Kept = {
  v: number;
  draws: boolean | null; // the way of a walk is drawn; null: never answered
  walks: Walk[]; // newest first
  aim: Aim | null; // of the walk that goes
  ended?: boolean; // it is over, and its end has not been left yet
  late: Late | null; // of the walk that was last ended
  gone: Record<string, number>; // steps of the walks that are not kept, by day: they were walked all the same, and Health may show none
  asked?: boolean; // Android: the leave to write walks into Health Connect was asked for at a kept walk
};

/**
 * What the walk that goes is for, and the steps of its day when it began. steps: null, as far as one likes. piece: the drawing it is to
 * finish. plan: it is a walk of the walking plan, of these minutes. paint: how much each unfinished drawing had then, by its order.
 */
export type Aim = { steps: number | null; piece: string | null; day: string; base: number; plan?: Session | null; paint?: Record<string, number> };

/** Steps a walk of that day counted from `base` on: until then Health may not have heard of all of them. */
type Late = { day: string; base: number; walked: number; until: number };

const LATE = 30 * 60_000; // so long Health may take

export const MOST = 300; // points of a kept way

/** Douglas and Peucker: from the two ends, the point that lies farthest from the line comes in next, until there are enough. */
export function thin<P extends number[]>(route: P[], most = MOST): P[] {
  if (route.length <= 2) return route;
  // A degree of longitude is shorter than one of latitude.
  const squeeze = Math.cos((route[0][0] * Math.PI) / 180);
  const farthest = (from: number, to: number) => {
    const [ax, ay, bx, by] = [route[from][1] * squeeze, route[from][0], route[to][1] * squeeze, route[to][0]];
    const long = (bx - ax) ** 2 + (by - ay) ** 2;
    let at = -1;
    let off = 1e-6; // degrees, a hand's width: nearer than that is on the line
    for (let i = from + 1; i < to; i += 1) {
      const [x, y] = [route[i][1] * squeeze, route[i][0]];
      const share = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) : 0;
      const away = Math.hypot(x - ax - share * (bx - ax), y - ay - share * (by - ay));
      if (away > off) [at, off] = [i, away];
    }
    return { from, to, at, off };
  };
  const taken = [0, route.length - 1];
  const open = [farthest(0, route.length - 1)];
  while (taken.length < most) {
    let best = -1;
    for (let i = 0; i < open.length; i += 1) if (open[i].at >= 0 && (best < 0 || open[i].off > open[best].off)) best = i;
    if (best < 0) break; // the rest lies on the lines
    const { from, to, at } = open[best];
    taken.push(at);
    open.splice(best, 1, farthest(from, at), farthest(at, to));
  }
  return taken.sort((a, b) => a - b).map((i) => route[i]);
}

const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const point = (value: unknown): value is Point => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n));

function walkOf(raw: unknown): Walk | null {
  const walk = raw as Walk;
  if (typeof walk?.id !== 'string' || ![walk.start, walk.end, walk.seconds, walk.metres].every(number)) return null;
  return { ...walk, steps: number(walk.steps) ? walk.steps : null, kcal: number(walk.kcal) ? walk.kcal : null, brisk: number(walk.brisk) ? walk.brisk : null, route: Array.isArray(walk.route) ? walk.route.filter(point) : [] };
}

const sessionOf = (raw: Session | null | undefined): Session | null => (number(raw?.minutes) && raw.minutes > 0 && number(raw.brisk) ? raw : null);
const paintOf = (raw: unknown): Aim['paint'] => (typeof raw === 'object' && raw !== null && !Array.isArray(raw)
  ? Object.fromEntries(Object.entries(raw).filter(([order, paint]) => /^\d+$/.test(order) && number(paint))) : undefined);
const aimOf = (raw: Aim | null): Aim | null => (typeof raw?.day === 'string' && number(raw.base)
  ? { ...raw, steps: number(raw.steps) ? raw.steps : null, piece: typeof raw.piece === 'string' ? raw.piece : null, ...(raw.plan ? { plan: sessionOf(raw.plan) } : null), ...(raw.paint !== undefined ? { paint: paintOf(raw.paint) } : null) } : null);
const lateOf = (raw: Late | null): Late | null => (typeof raw?.day === 'string' && number(raw.base) && number(raw.walked) && number(raw.until) ? raw : null);

const goneOf = (raw: unknown): Kept['gone'] => (typeof raw === 'object' && raw !== null && !Array.isArray(raw)
  ? Object.fromEntries(Object.entries(raw).filter(([day, steps]) => /^\d{4}-\d\d-\d\d$/.test(day) && number(steps))) : {});

const EMPTY: Kept = { v: 1, draws: null, walks: [], aim: null, late: null, gone: {} };

/** null when there is no file or it is broken as a whole. */
export function readKept(text: string | null): Kept | null {
  if (text === null) return null;
  try {
    const raw = JSON.parse(text);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const walks = Array.isArray(raw.walks) ? raw.walks.map(walkOf).filter((walk: Walk | null): walk is Walk => walk !== null) : [];
    return { ...raw, v: number(raw.v) ? raw.v : 1, draws: typeof raw.draws === 'boolean' ? raw.draws : null, walks, aim: aimOf(raw.aim), late: lateOf(raw.late), gone: goneOf(raw.gone) };
  } catch {
    return null;
  }
}

export function createWalks(disk: Disk) {
  let kept: Kept | null = null;
  const listeners = new Set<() => void>();

  const get = (): Kept => {
    if (kept) return kept;
    for (const file of disk.texts()) {
      kept = readKept(file);
      if (!kept) continue;
      try { disk.putAside(file!); } catch (error) { console.warn('Bream could not put its walks aside', error); }
      return kept;
    }
    return (kept = EMPTY);
  };

  const set = (change: Partial<Kept>) => {
    kept = { ...get(), ...change };
    try { disk.write(JSON.stringify(kept)); } catch (error) { console.warn('Bream could not keep its walks', error); }
    listeners.forEach((listener) => listener());
  };

  // With the steps of a walk that goes away, on its day.
  const without = (day: string, steps: number | null) => ({ ...get().gone, ...(steps ? { [day]: (get().gone[day] ?? 0) + steps } : null) });

  return {
    get,
    /** Keeps a walk, its way thinned. The same walk twice is one walk. */
    add({ pauses: _, ...walk }: Walk) {
      const others = get().walks.filter(({ id }) => id !== walk.id);
      set({ walks: [{ ...walk, route: thin(walk.route) }, ...others].sort((a, b) => b.start - a.start) });
    },
    remove(id: string) {
      const walk = get().walks.find((one) => one.id === id);
      if (walk) set({ walks: get().walks.filter((one) => one !== walk), gone: without(dayOf(new Date(walk.start)), walk.steps) });
    },
    /** A walk begins. */
    aim(aim: Aim) { set({ aim, ended: false }); },
    /** « Terminer »: whoever closes the app on its end finds that end again, and not a walk that pauses. */
    ended() { set({ ended: true }); },
    /** It is over, kept or not: its steps were walked. */
    over(steps: number | null, now: number) {
      const { aim, late } = get();
      set({ aim: null, ended: false, late: aim && steps ? { day: aim.day, base: aim.base, walked: steps, until: now + LATE } : late });
    },
    /** It was too short to be kept. */
    thrown(start: number, steps: number | null) { set({ gone: without(dayOf(new Date(start)), steps) }); },
    draw(draws: boolean) { set({ draws }); },
    /** True the first time only: a kept walk asks once for the leave to write. */
    askHealth() {
      if (get().asked) return false;
      set({ asked: true });
      return true;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    erase() {
      try { disk.erase(); } catch (error) { console.warn('Bream could not erase its walks', error); }
      kept = EMPTY;
      listeners.forEach((listener) => listener());
    },
  };
}
