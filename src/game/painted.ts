// The moment a drawing is whole while the game is not on the screen: there it celebrates by itself, here a screen of the app does.
import { useSyncExternalStore } from 'react';

import { islandState } from '../keep/save';
import { justPainted } from '../rules/painted';
import { island } from './island';
import { PRICES } from './useWaiting';

export type Painted = { id: string; order: number; who: string | null };

let last: Painted | null = null;
const listeners = new Set<() => void>();
const set = (next: Painted | null) => { if (next !== last) { last = next; listeners.forEach((listener) => listener()); } };

export const painted = {
  get: () => last,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  /** Before the new state is kept. alone: no game is on the screen. */
  hear(raw: unknown, alone: boolean) {
    const next = islandState(raw);
    if (!next) return;
    const news = justPainted(island.get().state, next, PRICES);
    if (alone && news) set(news);
  },
  /** It was looked at. */
  seen: () => set(null),
};

export const usePainted = () => useSyncExternalStore(painted.subscribe, painted.get, painted.get);
