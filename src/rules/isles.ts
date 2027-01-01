// The islands of the archipelago (modules/bream-island/game/isles.js), as the app's screens ask for them.
import type { Isle, IslandState } from '../game/messages';
import '../../modules/bream-island/game/pieces.js';
import '../../modules/bream-island/game/isles.js';
import '../../modules/bream-island/game/sorts.js';

const { PIECES, ISLES, HAND, opensAfter } = globalThis as unknown as {
  PIECES: { id: string; steps: number; on?: string; isle?: string }[];
  ISLES: { id: string; name: string }[];
  HAND: (isle?: string) => { id: string }[];
  opensAfter: (id: string) => number;
};
const KIND = new Map(PIECES.map((piece) => [piece.id, piece]));
const root = (id: string): string => { const on = KIND.get(id)?.on; return on ? root(on) : id; };

/** The ids of its cards: what can be painted there. */
export const handOf = (isle?: string): string[] => HAND(isle).map(({ id }) => id);

/** Whether that drawing can be had there: the larger bakery belongs to the first island alone. */
export const growsOn = (id: string, isle = 'home'): boolean => (KIND.get(id)?.isle ?? isle) === isle;

/** What it is called; null for the first, which is simply the island. */
export const nameOfIsle = (isle?: string): string | null => (isle && isle !== 'home' ? ISLES.find(({ id }) => id === isle)?.name ?? null : null);

/** All islands one has been on, the one one is on first. */
export const islesOf = (state: Isle & Pick<IslandState, 'isle' | 'isles'>): (Isle & { id: string })[] =>
  [{ id: state.isle ?? 'home', pieces: state.pieces, shelf: state.shelf }, ...Object.entries(state.isles ?? {}).map(([id, isle]) => ({ id, ...isle }))];

/** What stands or lies on any of them, without what one found there on coming to another than the first. */
export const allDrawings = (state: IslandState): { id: string; paint: number; order: number }[] =>
  islesOf(state).flatMap(({ id, pieces, shelf }) => [...pieces, ...(shelf ?? [])].filter(({ order }) => id === 'home' || order >= 3));

/** How many drawings one still has to paint until each card can be placed; 0: it can. As lockOf of the page's voyage.js. */
export function locksOf(state: Isle & Pick<IslandState, 'isle' | 'isles' | 'everywhere'>): (id: string) => number {
  const mine = islesOf(state).flatMap(({ pieces, shelf }) => [...pieces, ...(shelf ?? [])]);
  const had = new Set(mine.map(({ id }) => root(id)));
  // A house that is being made larger was painted before.
  const painted = mine.filter(({ id, paint, order }) => order >= 3 && (KIND.get(id)?.on !== undefined || paint > (KIND.get(id)?.steps ?? Infinity) - 0.5)).length;
  return (id) => (state.everywhere || had.has(root(id)) ? 0 : Math.max(0, opensAfter(root(id)) - painted));
}
