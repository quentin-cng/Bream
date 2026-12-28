// A browser has no step sensor and nobody walks with it: an « Exemple » walker goes along a made-up path at 110 steps a minute, in a time
// that runs twenty times as fast, so that one sees in a minute what a walk does. Its steps come into the example's day, so that the island gets
// them. The walk is in the storage, so that it survives a reload.
import { walkExample } from '../health/here.web';
import { NONE, withEnergy, type Going, type Point, type Walk, type Walker } from './walker';

const PACE = 110; // steps a minute
const STRIDE = 0.72; // metres
const KEY = 'bream-example-going';
export const FAST = 20;
const EVERY = 1000; // the example's day gets the steps that often
const NEAR = 8; // metres between two points of the path
const GAP = 3; // seconds: a page that was put away for longer has not walked meanwhile
const LONGEST = 2 * 3600; // seconds of walking: then it stands still, whoever left it running

type State = { start: number; moving: number; mark: number; paused: number | null; rested?: boolean; place: boolean; given: number };

const stored = (): State | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return typeof kept?.start === 'number' ? kept : null;
  } catch {
    return null;
  }
};

let state = stored();
let beat: ReturnType<typeof setInterval> | undefined;
const watchers = new Set<() => void>();

// Moving time from dates, not from a timer. A clock that was set back adds nothing.
const seconds = (of: State) => of.moving + (of.paused === null ? Math.max(0, Math.min(GAP, (Date.now() - of.mark) / 1000)) * FAST : 0);
const stepsAfter = (s: number) => Math.floor((s * PACE) / 60);

// A walk that turns as it likes and always comes out the same: a wide slow round, with two waves on it.
const path: [number, number][] = [[43.6, -30]];
function routeOf(metres: number): Point[] {
  const count = Math.floor(metres / NEAR);
  while (path.length <= count) {
    const d = path.length * NEAR;
    const heading = d / 620 + 0.9 * Math.sin(d / 131) + 0.6 * Math.sin(d / 47);
    const [latitude, longitude] = path[path.length - 1];
    path.push([latitude + (NEAR * Math.cos(heading)) / 111_320, longitude + (NEAR * Math.sin(heading)) / 80_600]);
  }
  const speed = (PACE * STRIDE) / 60;
  return path.slice(0, count + 1).map(([latitude, longitude], i) => [latitude, longitude, Math.round((i * NEAR) / speed)]);
}

function get(): Going {
  if (!state) return { ...NONE, place: 'new' };
  const walked = seconds(state);
  const steps = stepsAfter(walked);
  const metres = steps * STRIDE;
  return withEnergy({
    phase: state.paused === null ? 'on' as const : 'paused' as const,
    start: state.start,
    seconds: walked,
    metres,
    steps,
    route: state.place ? routeOf(metres) : [],
    place: state.place ? 'yes' as const : 'no' as const,
    rested: state.rested ? state.paused : null,
  });
}

function write() {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch { /* it lasts as long as the page */ }
}

const tell = () => watchers.forEach((changed) => changed());

// Written down every few seconds: what was walked until now stays, whatever the clock does later. And the steps walked since the
// last time come into the example's day.
function give() {
  if (!state) return;
  if (state.paused === null) {
    if (!document.hidden) state.moving = seconds(state); // it walks only while it is looked at
    state.mark = Date.now();
    if (state.moving >= LONGEST) { state.paused = state.mark; state.rested = true; carryOn(); tell(); }
  }
  const steps = stepsAfter(seconds(state));
  if (steps > state.given) {
    walkExample(steps - state.given, 0);
    state.given = steps;
  }
  write();
}

function carryOn() {
  clearInterval(beat);
  if (state && state.paused === null) beat = setInterval(give, EVERY);
}

function change(next: State | null) {
  state = next;
  write();
  carryOn();
  tell();
}

carryOn();

export const walker: Walker = {
  can: true,
  get,

  async begin(place) {
    if (state) return;
    const now = Date.now();
    change({ start: now, moving: 0, mark: now, paused: null, place, given: 0 });
  },

  async pause() {
    if (!state || state.paused !== null) return;
    change({ ...state, moving: seconds(state), paused: Date.now() });
    give();
  },

  async resume() {
    if (!state || state.paused === null) return;
    change({ ...state, mark: Date.now(), paused: null, rested: false });
  },

  async end(): Promise<Walk> {
    await this.pause();
    if (!state) throw new Error('There is no walk to end');
    const { metres, steps, route } = get();
    const start = Math.round(state.paused! - state.moving * 1000); // as if it had been walked at the usual speed
    return withEnergy({ id: String(state.start), start, end: state.paused!, seconds: Math.floor(state.moving), metres: Math.round(metres), steps, route });
  },

  async brisk({ seconds: walked }) { return Math.floor(walked / 60); }, // 110 steps in each of them

  async drop() { change(null); },

  watch(changed) {
    watchers.add(changed);
    return () => { watchers.delete(changed); };
  },

  async save() { return false; }, // there is no Health
};
