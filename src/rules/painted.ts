import type { IslandState } from '../game/messages';

/** What became whole between two states of one island: the drawing, and who moved in with it. null: nothing. Two at once: the later one. */
export function justPainted(before: IslandState | null, after: IslandState, prices: Record<string, number>): { id: string; order: number; who: string | null } | null {
  if (!before) return null;
  const whole = (piece: { id: string; paint: number }) => piece.paint > (prices[piece.id] ?? Infinity) - 0.5; // as in game.js
  const open = new Set(before.pieces.filter((piece) => !whole(piece)).map(({ order }) => order)); // the island may have three houses: each has its own number
  const news = after.pieces.filter((piece) => open.has(piece.order) && whole(piece)).sort((a, b) => b.order - a.order);
  if (!news.length) return null;
  const known = new Set(before.who);
  return { id: news[0].id, order: news[0].order, who: after.who.find((who) => !known.has(who)) ?? null };
}
