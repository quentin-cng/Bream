// The walk that goes, for a screen: it is told when something is new, and every second while the time runs.
import { useEffect, useState, useSyncExternalStore } from 'react';

import { walker } from './here';
import type { Going } from './walker';

const phase = () => walker.get().phase;
/** Only whether there is one. */
export const usePhase = () => useSyncExternalStore(walker.watch, phase, phase);

export function useGoing(): Going {
  const [, again] = useState(0);
  const turn = () => again((n) => n + 1);
  useEffect(() => walker.watch(turn), []);
  const going = walker.get();
  useEffect(() => {
    if (going.phase !== 'on') return undefined;
    const beat = setInterval(turn, 1000);
    return () => clearInterval(beat);
  }, [going.phase]);
  return going;
}
