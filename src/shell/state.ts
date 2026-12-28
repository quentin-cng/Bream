// Where one is in the app. A module and not a context: a widget, a reminder or a test goes to a place by the same few calls as a finger.
import { useSyncExternalStore, type ReactNode } from 'react';

import type { Walk } from '../walk/walker';

export type PlaceKey = 'home' | 'progress' | 'friends' | 'profile';
type State = {
  place: PlaceKey;
  walk: boolean; // the screen of a walk is there: the island close by, the walk below it
  over: Walk | null; // the walk that has just been ended: that screen says what it was
  card: number | null; // how high its card turned out; null: not measured yet
  island: boolean; // the game itself is there, everything else is away
  pages: { key: number; page: ReactNode }[]; // what lies over a place, the last one on top
  sheet: ReactNode | null; // a small one from below
  tops: number; // grows when the place one is at is asked for once more: it goes back to its top
};

let state: State = { place: 'home', walk: false, over: null, card: null, island: false, pages: [], sheet: null, tops: 0 };
let made = 0;
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => { state = { ...state, ...change }; listeners.forEach((listener) => listener()); };

export const shell = {
  get: () => state,
  go(place: PlaceKey) {
    const here = place === state.place && !state.walk && !state.island && !state.pages.length && !state.sheet;
    set({ place, walk: false, over: null, island: false, pages: [], sheet: null, tops: state.tops + (here ? 1 : 0) });
  },
  /** Into the game. A walk goes on behind it. */
  enter: () => set({ island: true, pages: [], sheet: null }),
  leave: () => set({ island: false }),
  /** The screen of the walk that goes, or away from it: the walk itself goes on. */
  walk: (on: boolean) => set({ walk: on, over: null, ...(on ? { place: 'home' as const, island: false, pages: [], sheet: null } : null) }),
  over: (walk: Walk) => set({ walk: true, over: walk, card: null, sheet: null }),
  measured: (card: number) => { if (state.over && card && card !== state.card) set({ card }); }, // 0: it is behind a page
  open: (page: ReactNode) => set({ pages: [...state.pages, { key: ++made, page }], sheet: null, island: false }),
  close: () => set({ pages: state.pages.slice(0, -1) }),
  sheet: (sheet: ReactNode | null) => set({ sheet }),
  /** One step back, as Android's own button asks for it. False: there is nowhere to go back to. */
  back(): boolean {
    if (state.sheet) set({ sheet: null });
    else if (state.pages.length) shell.close();
    else if (state.island) shell.leave();
    else if (state.over) return true; // it is not kept yet: its own button does that
    else if (state.walk) shell.walk(false);
    else if (state.place !== 'home') shell.go('home');
    else return false;
    return true;
  },
};

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useShell = () => useSyncExternalStore(subscribe, shell.get, shell.get);
