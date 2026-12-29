// Health Connect through react-native-health-connect, which is handed in with React Native's AppState. No origin is filtered: Health
// Connect settles by its own priorities which of a phone and a watch counted a walk. A stretch without a record comes back from the
// library as 0: only the list of who wrote into it tells the two apart. What the library cannot say is asked of modules/bream-phone.
import type * as HealthConnect from 'react-native-health-connect';

import { addDays, daysBetween, daysFrom, dayOf, midnight } from '../rules/day';
import { emptyDay, emptyHours } from './shapes';
import type { HealthSource, HealthStatus, Weight } from './source';

type Library = Pick<typeof HealthConnect, 'SdkAvailabilityStatus' | 'getSdkStatus' | 'initialize' | 'getGrantedPermissions'
  | 'requestPermission' | 'aggregateRecord' | 'aggregateGroupByPeriod' | 'aggregateGroupByDuration'
  | 'readRecords' | 'insertRecords' | 'deleteRecordsByUuids'>;

/** BreamPhoneModule.kt. healthHistory: may what was written more than 30 days before the first yes be read; 'none': there is no such
 *  permission here. asked: was a question put before, which Health Connect does not say. */
export type Beside = {
  healthHistory(): Promise<'none' | 'yes' | 'no'>;
  asked(what: 'history' | 'weight'): boolean;
  noteAsked(what: 'history' | 'weight'): void;
  app?(): string; // what Health Connect calls the writer of Bream's own records
};
const ALONE: Beside = { healthHistory: async () => 'none', asked: () => false, noteAsked: () => {} };
const APP = 'com.bream.app'; // unless it is « Bream essai » (android/app/build.gradle)

type App = {
  currentState: string | null;
  addEventListener(type: 'change', listener: (state: string) => void): { remove(): void };
};

// What a day is made of, and where the library puts each total.
const KINDS = [
  { field: 'steps', recordType: 'Steps', of: (total: any) => total.COUNT_TOTAL },
  { field: 'metres', recordType: 'Distance', of: (total: any) => total.DISTANCE.inMeters },
  { field: 'floors', recordType: 'FloorsClimbed', of: (total: any) => total.FLOORS_CLIMBED_TOTAL },
  { field: 'minutes', recordType: 'ExerciseSession', of: (total: any) => total.EXERCISE_DURATION_TOTAL.inSeconds / 60 },
  { field: 'kcal', recordType: 'ActiveCaloriesBurned', of: (total: any) => total.ACTIVE_CALORIES_TOTAL.inKilocalories },
] as const;
type Kind = typeof KINDS[number];
const STEPS = KINDS[0];

// The total of one stretch, rounded down; null when nothing was written into it.
function amount(kind: Kind, total: { dataOrigins: string[] }): number | null {
  if (!total.dataOrigins.length) return null;
  const value: unknown = kind.of(total);
  const sound = kind === STEPS ? Number.isSafeInteger(value) : Number.isFinite(value);
  if (!sound || (value as number) < 0) throw new Error(`Invalid Health Connect ${kind.field}`);
  return Math.floor(value as number);
}

const between = (start: Date, end: Date) => ({ operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() });
const earlier = (a: Date, b: Date) => (a < b ? a : b);

// Health Connect lets an app read from 30 days before it was first allowed to, and may answer a stretch that begins earlier with an error.
// Nobody says when that was, so after a failure the first day that can be read is looked for. null: none of the stretch can be.
// Android 16 was seen to give no error: it leaves out what is older, so the first day it gives is cut at that hour, and nothing says so.
async function reach<T>(from: Date, to: Date, ask: (start: Date, end: Date) => Promise<T>): Promise<T | null> {
  try {
    return await ask(from, to);
  } catch (error) {
    let sure = addDays(dayOf(new Date()), -29);
    let first = dayOf(from);
    if (first >= sure) throw error;
    while (first < sure) {
      const half = addDays(first, Math.floor(daysBetween(first, sure) / 2));
      try {
        await ask(midnight(half), midnight(addDays(half, 1)));
        sure = half;
      } catch {
        first = addDays(half, 1);
      }
    }
    const start = midnight(first);
    return start < to ? ask(start > from ? start : from, to) : null;
  }
}

export function healthConnect(library: Library, app: App, beside: Beside = ALONE): HealthSource {
  const available = async () =>
    await library.getSdkStatus() === library.SdkAvailabilityStatus.SDK_AVAILABLE && await library.initialize();

  // The kinds that may be read; none where there is no Health Connect. To ask for another is an error.
  const allowed = async (): Promise<Set<string>> => new Set(await available()
    ? (await library.getGrantedPermissions()).filter((p) => p.accessType === 'read').map((p) => p.recordType)
    : []);

  let asking: Promise<boolean> | null = null; // the question of the weight, while it is out

  // Steps alone decide: the others may be refused.
  const status = async (): Promise<HealthStatus> => {
    try {
      if (!await available()) return 'none';
      return (await allowed()).has('Steps') ? 'asked' : 'new';
    } catch (error) {
      console.warn('Could not check Health Connect', error);
      return 'error';
    }
  };

  // Both ways or neither: what was written without being allowed to read it would be gone from the list.
  const weighs = async () => await available()
    && (await library.getGrantedPermissions()).filter((p) => p.recordType === 'Weight').length === 2;

  async function weighings(from: Date, to: Date) {
    const read = async (start: Date, end: Date) => {
      const records = [];
      let pageToken: string | undefined;
      do {
        const page = await library.readRecords('Weight', { timeRangeFilter: between(start, end), pageToken });
        records.push(...page.records);
        pageToken = page.pageToken || undefined;
      } while (pageToken);
      return records;
    };
    return await reach(from, to, read) ?? [];
  }

  // Without the history permission the first day that can be read is cut at the hour of the first yes, and nothing says so: it is not
  // shown at all. That is the first day with steps, when nothing can be read before it and it lies 30 days back or more (a record that
  // began later cannot be cut).
  async function cut(day: string): Promise<boolean> {
    const today = dayOf(new Date());
    if (day > addDays(today, -30) || await beside.healthHistory() === 'yes') return false;
    try {
      const before = await library.aggregateRecord({ recordType: 'Steps', timeRangeFilter: between(midnight(addDays(today, -3650)), midnight(day)) });
      return !before.dataOrigins.length;
    } catch {
      return false; // this Health Connect refuses what is too old: reach() began with a whole day
    }
  }

  // The days of a stretch that have something of one kind.
  async function byDay(kind: Kind, from: string, to: string): Promise<[string, number][]> {
    const start = midnight(from);
    const end = earlier(midnight(addDays(to, 1)), new Date());
    if (start >= end) return [];
    const groups = await reach(start, end, (a, b) => library.aggregateGroupByPeriod({
      recordType: kind.recordType, timeRangeFilter: between(a, b), timeRangeSlicer: { period: 'DAYS', length: 1 },
    }));
    return (groups ?? []).flatMap((group): [string, number][] => {
      const date = group.startTime.slice(0, 10); // a local time without a zone: '2026-12-26T00:00'
      const value = amount(kind, group.result);
      return value === null ? [] : [[date, value]];
    });
  }

  return {
    example: false,
    status,

    // Up to Android 13 Santé Connect is an app that may not be on the phone, or not new enough. Since 14 it is part of it.
    async toInstall() {
      try {
        return await library.getSdkStatus() === library.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED;
      } catch (error) {
        console.warn('Could not check Health Connect', error);
        return false;
      }
    },

    // Health Connect tells what is allowed, not what was asked. Steps and nothing else is what a link from before looks like (the first
    // version asked for steps alone); one who allowed some of the others and refused the rest is not asked again. The older days have
    // their own word of having been asked.
    async missing() {
      try {
        const kinds = await allowed();
        if (!kinds.has(STEPS.recordType)) return false;
        if (!KINDS.some((kind) => kind !== STEPS && kinds.has(kind.recordType))) return true;
        return !beside.asked('history') && await beside.healthHistory() === 'no';
      } catch (error) {
        console.warn('Could not check Health Connect', error);
        return false;
      }
    },

    async connect() {
      try {
        if (!await available()) return 'none';
        const older = await beside.healthHistory() !== 'none';
        await library.requestPermission([
          ...KINDS.map(({ recordType }) => ({ accessType: 'read' as const, recordType })),
          ...(older ? [{ accessType: 'read' as const, recordType: 'ReadHealthDataHistory' as const }] : []),
          { accessType: 'write' as const, recordType: 'ExerciseSession' as const }, // a kept walk (src/walk/workout.ts)
        ]);
        if (older) beside.noteAsked('history');
      } catch (error) {
        console.warn('Could not ask Health Connect', error);
        return 'error';
      }
      return status();
    },

    // Asked once: Health Connect would show its screen again at every visit after a first no. True: weights are kept there.
    askWeight() {
      asking ??= (async () => {
        try {
          if (!await available()) return false;
          if (!beside.asked('weight') && !await weighs()) {
            await library.requestPermission([{ accessType: 'read', recordType: 'Weight' }, { accessType: 'write', recordType: 'Weight' }]);
            beside.noteAsked('weight');
          }
          return await weighs();
        } catch (error) {
          console.warn('Could not ask Health Connect for the weight', error);
          return false;
        }
      })().finally(() => { asking = null; });
      return asking;
    },

    async weights() {
      if (!await weighs()) return [];
      const now = new Date();
      const from = new Date(now);
      from.setFullYear(now.getFullYear() - 2);
      const tomorrow = new Date(now.getTime() + 86_400_000); // a scale whose clock runs ahead
      const found: Weight[] = (await weighings(from, tomorrow)).map(({ time, weight }) => ({ at: Date.parse(time), kg: weight.inKilograms }));
      if (!found.every(({ at, kg }) => Number.isFinite(at) && Number.isFinite(kg) && kg > 0)) throw new Error('Invalid Health Connect weights');
      return found.sort((a, b) => a.at - b.at);
    },

    async addWeight(kg) {
      if (!Number.isFinite(kg) || kg <= 0) return false;
      try {
        if (!await weighs()) return false;
        await library.insertRecords([{
          recordType: 'Weight', time: new Date().toISOString(), weight: { value: kg, unit: 'kilograms' },
          metadata: { recordingMethod: 3 }, // typed in by hand
        }]);
        return true;
      } catch (error) {
        console.warn('Could not write the weight to Health Connect', error);
        return false;
      }
    },

    // Only what Bream wrote: Health Connect lets no app take away another's.
    async removeWeight(at) {
      try {
        if (!await weighs()) return false;
        const own = (await weighings(new Date(at), new Date(at + 1)))
          .filter(({ time, metadata }) => Date.parse(time) === at && metadata?.dataOrigin === (beside.app?.() ?? APP));
        if (!own.length) return false;
        await library.deleteRecordsByUuids('Weight', own.map(({ metadata }) => metadata!.id!), []);
        return true;
      } catch (error) {
        console.warn('Could not take the weight out of Health Connect', error);
        return false;
      }
    },

    // A book older than what can be read (a phone restored from a backup, or permission taken away and given again) gets the total of what
    // can be read, which is less than it has counted: the island takes nothing until that is passed. No step is counted twice, and those
    // walked until then are not seen.
    async since(moment) {
      const now = new Date();
      if (moment >= now.getTime() || !(await allowed()).has('Steps')) return null;
      const total = await reach(new Date(moment), now, (a, b) => library.aggregateRecord({ recordType: 'Steps', timeRangeFilter: between(a, b) }));
      return total && amount(STEPS, total);
    },

    async days(from, to) {
      const days = daysFrom(from, to).map(emptyDay);
      const found = new Map(days.map((day) => [day.date, day]));
      const kinds = await allowed();
      await Promise.all(KINDS.filter((kind) => kinds.has(kind.recordType)).map(async (kind) => {
        for (const [date, value] of await byDay(kind, from, to)) {
          const day = found.get(date);
          if (!day) throw new Error('Invalid Health Connect day');
          day[kind.field] = value;
        }
      }));
      const first = days.findIndex((day) => day.steps !== null);
      if (first >= 0 && await cut(days[first].date)) days[first] = emptyDay(days[first].date);
      return days;
    },

    async hours(day) {
      const hours = emptyHours();
      const start = midnight(day);
      const end = earlier(midnight(addDays(day, 1)), new Date());
      if (start >= end || !(await allowed()).has('Steps')) return hours;
      const groups = await reach(start, end, (a, b) => library.aggregateGroupByDuration({
        recordType: 'Steps', timeRangeFilter: between(a, b), timeRangeSlicer: { duration: 'HOURS', length: 1 },
      }));
      for (const group of groups ?? []) {
        const hour = new Date(group.startTime).getHours();
        const steps = amount(STEPS, group.result);
        if (steps !== null) hours[hour] = (hours[hour] ?? 0) + steps; // the hour that comes twice in October is one
      }
      return hours.some((steps) => steps !== null) && await cut(day) ? emptyHours() : hours;
    },

    async begins() {
      if (!(await allowed()).has('Steps')) return null;
      const today = dayOf(new Date());
      const days = await byDay(STEPS, addDays(today, -3650), today); // ten years: all there is
      const [first = null, second = null] = days.map(([date]) => date).sort();
      return first !== null && await cut(first) ? second : first;
    },

    // Health Connect tells nobody of new records: look when the app comes to the front, and twice a minute while it is there.
    watch(changed) {
      const front = app.addEventListener('change', (state) => { if (state === 'active') changed(); });
      const timer = setInterval(() => { if (app.currentState === 'active') changed(); }, 30_000);
      return () => { front.remove(); clearInterval(timer); };
    },
  };
}
