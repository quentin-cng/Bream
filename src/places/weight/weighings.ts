// Where the weighings are: in the phone's Health, and in the app's save those that Health would not keep. The screens see one list.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import type { Weight } from '../../health/source';
import { keep, useKeep } from '../../keep';
import { trendOf } from '../../rules/weight';
import { source } from '../../walk/source';

type Read = {
  health: boolean; // there is a Health that holds weights
  found: Weight[] | null; // what it holds; null until it has answered
  failed: boolean;
};

let read: Read = { health: false, found: null, failed: false };
const listeners = new Set<() => void>();
const get = () => read;
const set = (change: Partial<Read>) => { read = { ...read, ...change }; listeners.forEach((listener) => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Puts Health's question, which shows itself only the first time, and reads. */
export async function loadWeighings(): Promise<void> {
  try {
    const health = await source.askWeight();
    set({ health, found: await source.weights(), failed: false });
  } catch (error) {
    console.warn('Bream could not read the weighings', error);
    set({ failed: true });
  }
}

// A scale or another app may have written one meanwhile.
AppState.addEventListener('change', (state) => { if (state === 'active' && read.found) void loadWeighings(); });

// What no grown person weighs is a slip of a scale or of a finger in another app: it would bend the trend for months.
const together = (found: Weight[], saved: Weight[]) => [...found, ...saved].filter(({ kg }) => kg >= 20 && kg <= 400).sort((a, b) => a.at - b.at);

export const allWeighings = () => together(read.found ?? [], keep.get().weighings);

/** For who follows the weight only: it asks Health. The list is oldest first, null while it is not read. */
export function useWeighings() {
  const { health, found, failed } = useSyncExternalStore(subscribe, get, get);
  const { weighings } = useKeep();
  useEffect(() => { void loadWeighings(); }, []);
  const list = useMemo(() => (found ? together(found, weighings) : null), [found, weighings]);
  const points = useMemo(() => trendOf(list ?? []), [list]);
  return { list, points, health, failed };
}

export async function addWeighing(kg: number): Promise<void> {
  if (await source.addWeight(kg)) await loadWeighings();
  else keep.set({ weighings: [...keep.get().weighings, { at: Date.now(), kg }] });
}

/** False when it is Health's and another app wrote it. */
export async function removeWeighing(at: number): Promise<boolean> {
  const saved = keep.get().weighings;
  if (saved.some((one) => one.at === at)) {
    keep.set({ weighings: saved.filter((one) => one.at !== at) });
    return true;
  }
  const gone = await source.removeWeight(at);
  if (gone) await loadWeighings();
  return gone;
}

/** No kilo is to be seen: the weight's own switch, or « Sans les nombres ». */
export function useHidden(): boolean {
  const { weight, gentle } = useKeep();
  return weight.hidden || gentle;
}
