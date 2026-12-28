// A browser has no Health: 400 days of a usual walker are made up, and every screen says « Exemple ». A day comes from its date alone,
// by sums that every engine works out alike, so it is the same on every machine and at every hour.
import { addDays, dayOf, daysFrom, midnight, weekdayOf } from '../rules/day';
import { emptyDay } from './shapes';
import type { Day, HealthSource, Weight } from './source';

const DAYS = 400;
const LAZY = [['02-09', '02-15'], ['08-10', '08-16']]; // two weeks of every year
const STATUS = 'bream-example-health';
const WALKED = 'bream-example-walk';
const WEIGHED = 'bream-example-weight';
// For a test: the weighings a scale wrote, in place of the made-up ones, or 'none' for a phone whose Health holds no weight.
const SCALE = 'bream-example-scale';

type Walked = [moment: number, steps: number];

const stored = (key: string): unknown => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const store = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* it lasts as long as the page */ }
};

const kept = stored(WALKED);
const walked: Walked[] = Array.isArray(kept) ? kept : []; // what walkExample added
const typed = stored(WEIGHED);
const weighed: Weight[] = Array.isArray(typed) ? typed : []; // what addWeight added
const scale = stored(SCALE);
let asked = stored(STATUS) === 'asked';
const watchers = new Set<() => void>();

// The same text gives the same numbers, from 0 to 1.
function generator(text: string) {
  let state = 2166136261;
  for (const c of text) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Steps of the 24 clock hours of a day, as if it were over: nothing at night, a walk in the morning, at noon and in the evening.
function made(day: string): number[] {
  const random = generator(day);
  const weekday = weekdayOf(day); // 5 Saturday, 6 Sunday
  const usual = weekday === 5 ? 1.3 : weekday === 6 ? 0.7 : 1;
  const lazy = LAZY.some(([from, to]) => day.slice(5) >= from && day.slice(5) <= to);
  const total = Math.round(6000 * usual * (lazy ? 0.3 : 1) * (0.7 + 0.6 * random()));
  const wake = weekday >= 5 ? 9 : 7;
  const weights = Array.from({ length: 24 }, (_, hour) => (hour >= wake && hour <= 22 ? 0.3 * random() : 0));
  for (const [hour, high] of [[wake + 1, 1.5], [12, 1.5], [17 + Math.floor(random() * 3), 2.5]]) weights[hour] += high * (0.5 + random());
  const all = weights.reduce((sum, weight) => sum + weight, 0);
  let done = 0;
  let given = 0;
  return weights.map((weight) => {
    done += weight;
    const steps = Math.round((total * done) / all) - given; // rounded as a running sum, so that the hours make the day
    given += steps;
    return steps;
  });
}

const first = () => addDays(dayOf(new Date()), 1 - DAYS);

// The steps of each clock hour of a day that had been taken at a moment: an hour that was running gives its part.
function taken(day: string, until: number): number[] {
  if (day < first() || day > dayOf(new Date())) return Array<number>(24).fill(0);
  const date = midnight(day);
  const clock = (hour: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour).getTime();
  const hours = made(day).map((steps, hour) => {
    const from = clock(hour);
    const to = clock(hour + 1);
    if (until >= to) return steps;
    return until <= from ? 0 : Math.floor((steps * (until - from)) / (to - from));
  });
  for (const [moment, steps] of walked) {
    const at = new Date(moment);
    if (moment <= until && dayOf(at) === day) hours[at.getHours()] += steps;
  }
  return hours;
}

const total = (day: string, until: number) => taken(day, until).reduce((sum, steps) => sum + steps, 0);
const whole = (value: number) => Math.floor(value) || null;

// Distance, floors, minutes and energy follow from the steps, by a measure that the day keeps to itself: a walker’s, 0,7 to 0,75 m a
// step, and a quarter to nearly half of the steps taken briskly, 100 to 115 in a minute: only those are exercise.
function dayAt(date: string, now: number): Day {
  const steps = total(date, now);
  if (!steps) return emptyDay(date);
  const random = generator(`${date} more`);
  const [stride, climb, pace, burn, brisk] = [0.7 + 0.05 * random(), 0.0016 * random(), 100 + 15 * random(), 0.035 + 0.01 * random(), 0.25 + 0.2 * random()];
  return { date, steps, metres: whole(steps * stride), floors: whole(steps * climb), minutes: whole((steps * brisk) / pace), kcal: whole(steps * burn) };
}

// One weighing a week for two years, slowly downwards, with the ups and downs of a scale.
function madeWeights(): Weight[] {
  const today = dayOf(new Date());
  return Array.from({ length: 104 }, (_, i) => {
    const day = addDays(today, -7 * (104 - i));
    const kg = 84 - (6 * i) / 104 + generator(`${day} weight`)() - 0.5;
    return { at: midnight(day).setHours(8), kg: Math.round(kg * 10) / 10 };
  });
}

export const source: HealthSource = {
  example: true,

  async status() { return asked ? 'asked' : 'new'; },

  async missing() { return false; }, // the made-up days have every kind

  async connect() {
    asked = true;
    store(STATUS, 'asked');
    return 'asked';
  },

  async askWeight() { return scale !== 'none'; },

  // The made-up ones are as from a scale: they cannot be taken away here, only what was typed.
  async weights() { return scale === 'none' ? [] : [...(Array.isArray(scale) ? scale as Weight[] : madeWeights()), ...weighed]; },

  async addWeight(kg) {
    if (scale === 'none' || !Number.isFinite(kg) || kg <= 0) return false;
    weighed.push({ at: Date.now(), kg });
    store(WEIGHED, weighed);
    return true;
  },

  async removeWeight(at) {
    const i = weighed.findIndex((one) => one.at === at);
    if (i < 0) return false;
    weighed.splice(i, 1);
    store(WEIGHED, weighed);
    return true;
  },

  async since(moment) {
    const now = Date.now();
    if (moment >= now) return null;
    const start = dayOf(new Date(moment));
    const days = daysFrom(start > first() ? start : first(), dayOf(new Date(now)));
    return days.reduce((sum, day) => sum + total(day, now) - total(day, moment), 0) || null;
  },

  async days(from, to) {
    const now = Date.now();
    return daysFrom(from, to).map((date) => dayAt(date, now));
  },

  async hours(day) { return taken(day, Date.now()).map((steps) => steps || null); },

  async begins() { return first(); },

  watch(changed) {
    watchers.add(changed);
    return () => { watchers.delete(changed); };
  },
};

/** Walks before one's eyes: the steps come in over that time, about once a second; 0: at once. */
export function walkExample(steps: number, ms: number): void {
  const portions = Math.max(1, Math.round(ms / 1000));
  let done = 0;
  const walk = () => {
    done += 1;
    const share = Math.floor((steps * done) / portions) - Math.floor((steps * (done - 1)) / portions);
    if (share > 0) {
      walked.push([Date.now(), share]);
      store(WALKED, walked);
      watchers.forEach((changed) => changed());
    }
    if (done < portions) setTimeout(walk, ms / portions);
  };
  if (ms) setTimeout(walk, ms / portions);
  else walk();
}
