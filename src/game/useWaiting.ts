import { useEffect, useState } from 'react';

import { source } from '../walk/source';
import { useHistory } from '../health/history';
import { nextPiece, waiting } from '../rules/waiting';
import '../../modules/bream-island/game/pieces.js';
import { useIsland } from './island';

const { PIECES } = globalThis as unknown as { PIECES: { id: string; steps: number }[] };
export const PRICES = Object.fromEntries(PIECES.map(({ id, steps }) => [id, steps]));

export type Waiting = {
  steps: number; // that will flow into the island when it is entered
  all: number; // with those that no drawing can take yet
  next: ReturnType<typeof nextPiece>;
};

/** What waits for the island, by the island's own rule: the phone's steps since its book began, less what the book has counted. */
export function useWaiting(): Waiting {
  const { state } = useIsland();
  const { at } = useHistory();
  const since = state?.linked ? state.book?.since : undefined;
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    if (since === undefined) { setTotal(null); return undefined; }
    let here = true;
    source.since(since).then((steps) => { if (here) setTotal(steps); }, () => {});
    return () => { here = false; };
  }, [since, at, state?.book?.counted]);

  if (!state) return { steps: 0, all: 0, next: null };
  const canTake = nextPiece({ pieces: state.pieces, waiting: 0 }, PRICES) !== null;
  const asked = { total, book: since === undefined ? null : state.book, bank: state.bank };
  const steps = waiting({ ...asked, canTake });
  return { steps, all: waiting({ ...asked, canTake: true }), next: nextPiece({ pieces: state.pieces, waiting: steps }, PRICES) };
}
