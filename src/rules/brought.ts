// What a walk brought to the island: the one drawing its end is about, with its paint before and now.
import type { IslandState } from '../game/messages';

type Pieces = IslandState['pieces'];
type Prices = Record<string, number>; // the steps of pieces.js by id

export type Brought = {
  id: string;
  order: number; // its own number on the island, where two may be of one kind
  from: number | null; // the paint it had as the walk began; null: that was not kept
  to: number;
  price: number;
  whole: boolean;
};

const whole = (paint: number, price: number) => paint > price - 0.5; // as in game.js

/** The paint of every unfinished drawing, by its order: what a walk keeps of the island as it begins. */
export const unfinished = (pieces: Pieces, prices: Prices): Record<string, number> =>
  Object.fromEntries(pieces.filter(({ id, paint }) => !whole(paint, prices[id])).map(({ order, paint }) => [order, paint]));

/**
 * The drawing this walk finished (the later of two), else the one that is being painted, the oldest unfinished one. null: there is
 * neither, the steps went into the reserve. before: `unfinished` as the walk began. waiting: steps the island has not poured yet; they
 * go to the drawings in their order.
 */
export function brought(pieces: Pieces, before: Record<string, number> | undefined, prices: Prices, waiting = 0): Brought | null {
  let left = waiting;
  const now = [...pieces].sort((a, b) => a.order - b.order).map((piece) => {
    const take = whole(piece.paint, prices[piece.id]) ? 0 : Math.min(left, prices[piece.id] - piece.paint);
    left -= take;
    return { ...piece, paint: piece.paint + take };
  });
  const open = (order: number) => before?.[order] !== undefined;
  // Drawings are painted oldest first: one that is whole and newer than one the walk found unfinished was placed on the way.
  const first = Math.min(...now.filter(({ order }) => open(order)).map(({ order }) => order));
  const finished = now.filter(({ id, paint, order }) => whole(paint, prices[id]) && (open(order) || order > first)).pop();
  const piece = finished ?? now.find(({ id, paint }) => !whole(paint, prices[id]));
  if (!piece) return null;
  const price = prices[piece.id];
  const done = whole(piece.paint, price);
  return { id: piece.id, order: piece.order, from: before ? Math.min(before[piece.order] ?? 0, piece.paint) : null, to: done ? price : piece.paint, price, whole: done };
}
