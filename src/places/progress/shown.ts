// Which kind of number Progrès shows. It stands here so that a card on another screen can open it there.
import { useSyncExternalStore } from 'react';

export type Shown = 'steps' | 'distance' | 'energy' | 'minutes' | 'weight';

let now: Shown = 'steps';
const listeners = new Set<() => void>();

export const shown = {
  get: () => now,
  set(kind: Shown) { now = kind; listeners.forEach((listener) => listener()); },
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
export const useShown = () => useSyncExternalStore(shown.subscribe, shown.get, shown.get);
