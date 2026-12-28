// The iPhone's walker through modules/bream-walk, which is handed in; where there is none, no walk can be recorded.
import type { Weight } from '../health/source';
import { noWalker, withEnergy, type Going, type Walk, type Walker } from './walker';

export interface BreamWalk {
  read(): Omit<Going, 'kcal'>;
  begin(withPlace: boolean): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  end(): Promise<Omit<Walk, 'kcal'>>;
  brisk(): Promise<number | null>;
  drop(): Promise<void>;
  save(walk: Walk): Promise<boolean>;
  addListener(event: 'onChange', listener: () => void): { remove(): void };
}

export function phoneWalker(native: BreamWalk | null, weights: () => Promise<Weight[]> = async () => []): Walker {
  if (!native) return noWalker;
  // The newest weighing Health lets Bream read; reading asks nobody anything.
  let kilos: number | undefined;
  const weigh = () => weights().then((all) => { kilos = all.at(-1)?.kg; }, () => {});
  void weigh();
  const watchers = new Set<() => void>();
  const tell = () => watchers.forEach((changed) => changed());
  native.addListener('onChange', tell);
  const then = async <T,>(done: Promise<T>) => {
    try { return await done; } finally { tell(); }
  };
  return {
    can: true,
    get: () => withEnergy(native.read(), kilos),
    begin: (withPlace) => { void weigh(); return then(native.begin(withPlace)); },
    pause: () => then(native.pause()),
    resume: () => then(native.resume()),
    end: async () => {
      const [walk] = await Promise.all([then(native.end()), weigh()]);
      return withEnergy(walk, kilos);
    },
    brisk: async () => { try { return await native.brisk(); } catch { return null; } }, // a build without it has no such function
    drop: () => then(native.drop()),
    watch(changed) {
      watchers.add(changed);
      return () => { watchers.delete(changed); };
    },
    async save(walk) {
      if (walk.end < walk.start) return false; // the clock was set back: the phone's health record ends the app over such a workout
      try {
        return await native.save(walk);
      } catch (error) {
        console.warn('Could not write the walk into Health', error);
        return false;
      }
    },
  };
}
