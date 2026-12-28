// A recorded walk (docs/design/2026-12-26-app/PLAN.md, section 12): what the screens ask of whoever counts it.
import { kcalOf } from './facts';

export type Point = [latitude: number, longitude: number, second: number]; // the second is of moving time

export type Going = {
  phase: 'none' | 'on' | 'paused';
  start: number; // milliseconds since 1970, 0 while there is none
  seconds: number; // of moving time, at the moment it was asked
  metres: number;
  steps: number | null; // null: no step sensor has told any
  kcal: number | null; // estimated (facts.ts, kcalOf); null while neither steps nor metres are known
  route: Point[];
  place: 'new' | 'yes' | 'no'; // of a walk that goes: is its way drawn. While there is none: what the phone allows
  rested: number | null; // milliseconds since 1970: when it paused by itself, because nobody walked any more
  about?: boolean; // the metres are only reckoned from the steps
};

export type Walk = {
  id: string; start: number; end: number; seconds: number; metres: number; steps: number | null; kcal: number | null; route: Point[];
  brisk?: number | null; // whole minutes with 100 steps or more; null: nobody counted them
  pauses?: [from: number, to: number][]; // only between `end` and `save`
  about?: boolean; // the metres are only reckoned from the steps
};

export interface Walker {
  /** False where a walk cannot be recorded: then nothing of it is shown. */
  can: boolean;
  get(): Going;
  begin(withPlace: boolean): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  /** Pauses it if need be and gives it. It stays until `drop`, so that it is there again when the app was ended meanwhile. */
  end(): Promise<Walk>;
  /** Its brisk minutes, asked before `drop`: the sensor needs a moment for a long walk. */
  brisk(walk: Walk): Promise<number | null>;
  /** Forgets the walk that goes: it was kept, or thrown away. */
  drop(): Promise<void>;
  /** Calls when something is new, not for the passing of time; gives back how to stop. */
  watch(changed: () => void): () => void;
  /** As a workout into the phone's health record. False when it is not there afterwards. */
  save(walk: Walk): Promise<boolean>;
}

export const NONE: Going = { phase: 'none', start: 0, seconds: 0, metres: 0, steps: null, kcal: null, route: [], place: 'no', rested: null };

/** With the energy that goes with its metres and seconds: one equation for every phone. */
export const withEnergy = <T extends { metres: number; seconds: number; steps: number | null }>(walked: T, kilos?: number) =>
  ({ ...walked, kcal: walked.steps === null && !walked.metres ? null : kcalOf(walked.metres, walked.seconds, kilos) });

const nothing = async () => {};
export const noWalker: Walker = {
  can: false,
  get: () => NONE,
  begin: nothing,
  pause: nothing,
  resume: nothing,
  end: () => Promise.reject(new Error('No walk can be recorded here')),
  brisk: async () => null,
  drop: nothing,
  watch: () => () => {},
  save: async () => false,
};
