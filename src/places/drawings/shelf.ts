// What one's own island has of the drawings: which are painted, which is being painted, and which can still be painted.
//
// What is counted are the cards of the game: 19 drawings on the first island, 16 or 9 on the others. One that stands twice on the island counts once, and
// a house made larger is still the house. The three that are there from the beginning count: they are painted and one sees them. One that was put away counts too.
import type { IslandState } from '../../game/messages';
import { growsOn, handOf, locksOf } from '../../rules/isles';
import { PIECES, cardOf, comersOf, homesOf, under } from '../album/folk';

export type Drawing = {
  id: string; // the piece that is shown: a house in the size it has
  who: string[]; // who lives there, or will come
  since: string | null; // painted: the day the first of them was seen
  steps: number; // its price
  placed: boolean; // still to be painted and already on the island
  after: number; // so many drawings are to be painted before it can be placed
};

type Island = Pick<IslandState, 'isle' | 'isles' | 'everywhere' | 'pieces' | 'shelf' | 'who'>;

/** of: how many cards the island has. painting: the piece that is being painted, which is told as `now` and not again among those to come. */
export function shelfOf(island: Island, painting: string | null, met: Record<string, string>): { painted: Drawing[]; now: Drawing | null; toCome: Drawing[]; of: number } {
  const hand = handOf(island.isle);
  const lock = locksOf(island);
  const price = new Map(PIECES.map((piece) => [piece.id, piece.steps]));
  const rank = new Map(PIECES.map((piece, i) => [piece.id, i])); // a larger house stands after the smaller one
  const done = ({ id, paint }: { id: string; paint: number }) => paint > price.get(id)! - 0.5; // half a step short is painted, as in game.js

  // For each card: the largest of it that is painted, and when the last of it was placed.
  const standing = new Map<string, { id: string; order: number }>();
  for (const piece of [...island.pieces, ...(island.shelf ?? [])]) {
    const id = done(piece) ? piece.id : under(piece.id); // a house that is being made larger still shows the one before
    if (!id) continue;
    const had = standing.get(cardOf(id));
    standing.set(cardOf(id), {
      id: had && rank.get(had.id)! > rank.get(id)! ? had.id : id,
      order: Math.max(had?.order ?? 0, piece.order),
    });
  }

  const homes = homesOf(island);
  const painted = [...standing].sort(([, a], [, b]) => b.order - a.order).map(([card, { id }]): Drawing => {
    const who = island.who.filter((name) => homes[name] && cardOf(homes[name]) === card);
    const since = who.map((name) => met[name]).filter(Boolean).sort()[0] ?? null;
    return { id, who, since, steps: price.get(id)!, placed: false, after: 0 };
  });

  const open = (id: string): Drawing => ({
    id, who: comersOf(id, island.who), since: null, steps: price.get(id)!, placed: island.pieces.some((piece) => piece.id === id && !done(piece)), after: lock(id),
  });
  const toCome = PIECES.filter(({ id, on }) => id !== painting && hand.includes(cardOf(id)) && growsOn(id, island.isle) && (on ? standing.get(cardOf(id))?.id === on : !standing.has(id))).map(({ id }) => open(id));

  return { painted, now: painting === null ? null : open(painting), toCome, of: hand.length };
}
