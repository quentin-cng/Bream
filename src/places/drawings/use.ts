import { useIsland } from '../../game/island';
import { useWaiting } from '../../game/useWaiting';
import { useKeep } from '../../keep';
import { piece } from '../../words';
import { shelfOf } from './shelf';

/** The drawings of one's own island; null while the island has not told of itself. `next`: how far the one is that is being painted. */
export function useShelf() {
  const { state } = useIsland();
  const { met = {} } = useKeep();
  const { next } = useWaiting();
  return state ? { ...shelfOf(state, next?.id ?? null, met), next } : null;
}

export const nameOfPiece = (id: string) => piece(id).the[0].toUpperCase() + piece(id).the.slice(1);
