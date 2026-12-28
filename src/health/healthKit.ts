// Apple Health through modules/bream-health, which is handed in; null where there is none. Every answer is checked: what cannot be a
// number of anything is thrown, never shown. The status and the question never fail, they say 'error'; the numbers do fail.
import { daysFrom } from '../rules/day';
import { emptyDay, emptyHours, isDay } from './shapes';
import type { Day, HealthSource, Weight } from './source';

export interface BreamHealth {
  isAvailable(): Promise<boolean>;
  getAuthorizationStatus(): Promise<'should-request' | 'unnecessary' | 'unknown' | 'unavailable'>; // about steps alone
  getKindsStatus(): Promise<'should-request' | 'unnecessary' | 'unknown' | 'unavailable'>; // about all that is read
  requestAuthorization(): Promise<void>;
  requestWeightAuthorization(): Promise<void>;
  getWeights(): Promise<Weight[]>;
  saveWeight(kg: number): Promise<boolean>;
  removeWeight(at: number): Promise<boolean>;
  getStepsSince(moment: number): Promise<{ steps: number | null }>;
  getDays(from: string, to: string): Promise<Day[]>;
  getHours(day: string): Promise<(number | null)[]>;
  getFirstDay(): Promise<string | null>;
  addListener(event: 'onChange', listener: () => void): { remove(): void };
}

const wrong = (what: string) => new Error(`Invalid Apple Health ${what}`);

function amount(value: unknown, what: string): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw wrong(what);
  return value;
}

const isWeight = (w: any) => Number.isFinite(w?.at) && Number.isFinite(w?.kg) && w.kg > 0;

export function healthKit(native: BreamHealth | null): HealthSource {
  return {
    example: false,

    async status() {
      try {
        if (!native || !await native.isAvailable()) return 'none';
        const request = await native.getAuthorizationStatus();
        if (request === 'unavailable') return 'none';
        if (request === 'should-request') return 'new';
        return request === 'unnecessary' ? 'asked' : 'error';
      } catch (error) {
        console.warn('Could not check Apple Health', error);
        return 'error';
      }
    },

    async missing() {
      try {
        if (!native || !await native.isAvailable() || await native.getAuthorizationStatus() !== 'unnecessary') return false;
        return await native.getKindsStatus() === 'should-request';
      } catch (error) {
        console.warn('Could not check Apple Health', error);
        return false;
      }
    },

    async connect() {
      try {
        if (!native || !await native.isAvailable()) return 'none';
        await native.requestAuthorization();
        return 'asked'; // Apple does not say whether reading was allowed
      } catch (error) {
        console.warn('Could not ask Apple Health', error);
        return 'error';
      }
    },

    async askWeight() {
      try {
        if (!native || !await native.isAvailable()) return false;
        await native.requestWeightAuthorization();
        return true;
      } catch (error) {
        console.warn('Could not ask Apple Health for the weight', error);
        return false;
      }
    },

    async weights() {
      if (!native) return [];
      const found = await native.getWeights();
      if (!Array.isArray(found) || !found.every(isWeight)) throw wrong('weights');
      return found;
    },

    async addWeight(kg) {
      if (!native || !Number.isFinite(kg) || kg <= 0) return false;
      try {
        return await native.saveWeight(kg);
      } catch (error) {
        console.warn('Could not write the weight to Apple Health', error);
        return false;
      }
    },

    async removeWeight(at) {
      if (!native) return false;
      try {
        return await native.removeWeight(at);
      } catch (error) {
        console.warn('Could not take the weight out of Apple Health', error);
        return false;
      }
    },

    async since(moment) {
      if (!native) return null;
      const { steps } = await native.getStepsSince(moment);
      return amount(steps, 'step total');
    },

    async days(from, to) {
      const dates = daysFrom(from, to);
      if (!native || !dates.length) return dates.map(emptyDay);
      const found = await native.getDays(from, to);
      if (!Array.isArray(found) || found.length !== dates.length) throw wrong('days');
      return dates.map((date, i) => {
        const day = found[i];
        if (day?.date !== date) throw wrong('days');
        return {
          date,
          steps: amount(day.steps, 'steps'),
          metres: amount(day.metres, 'distance'),
          floors: amount(day.floors, 'floors'),
          minutes: amount(day.minutes, 'minutes'),
          kcal: amount(day.kcal, 'energy'),
        };
      });
    },

    async hours(day) {
      if (!native) return emptyHours();
      const hours = await native.getHours(day);
      if (!Array.isArray(hours) || hours.length !== 24) throw wrong('hours');
      return hours.map((steps) => amount(steps, 'hours'));
    },

    async begins() {
      if (!native) return null;
      const day = await native.getFirstDay();
      if (day !== null && !isDay(day)) throw wrong('first day');
      return day;
    },

    watch(changed) {
      const listener = native?.addListener('onChange', changed);
      return () => listener?.remove();
    },
  };
}
