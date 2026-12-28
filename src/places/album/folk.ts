// Who may live on the island, which drawing brings them and where they live, by the island's own pieces.js.
import type { IslandState } from '../../game/messages';
import '../../../modules/bream-island/game/pieces.js';

type Piece = { id: string; steps: number; on?: string; who?: [name: string, ...rest: unknown[]][] };
const { PIECES, PEOPLE } = globalThis as unknown as { PIECES: Piece[]; PEOPLE: Record<string, { name: string }> };
const KIND = new Map(PIECES.map((piece) => [piece.id, piece]));

export { PIECES };
export const nameOf = (who: string) => PEOPLE[who].name;

/** The piece that another one is put on: a house that was smaller. */
export const under = (id: string): string | undefined => KIND.get(id)?.on;

/** The card a piece belongs to: a house that was made larger is still the house. */
export const cardOf = (id: string): string => {
  const on = under(id);
  return on ? cardOf(on) : id;
};

/** Who comes to a drawing that is painted now: its own folk, as far as they are not on the island yet (moveIn of game.js). */
export const comersOf = (id: string, here: string[]) => (KIND.get(id)?.who ?? []).map(([name]) => name).filter((who) => !here.includes(who));

const listens = (piece: Piece, who: string) => piece.who?.some(([name]) => name === who) ?? false;

/**
 * The island tells who lives there, piece after piece, but not where. They are counted off by the rooms each piece has; where that does not
 * come out even, only who lives in a drawing of their own is placed. Whoever is not sure of a home gets none.
 */
export function homesOf(island: Pick<IslandState, 'pieces' | 'who'>): Record<string, string> {
  const painted: Piece[] = [];
  const rooms = island.pieces.flatMap(({ id, paint }) => {
    let kind = KIND.get(id);
    if (kind && paint > kind.steps - 0.5) painted.push(kind);
    else kind = KIND.get(kind?.on ?? ''); // a house that is being made larger keeps those of before
    return kind ? Array<string>(kind.who?.length ?? 0).fill(kind.id) : [];
  });
  const even = rooms.length === island.who.length;
  return Object.fromEntries(island.who.flatMap((who, i) => {
    const home = even ? rooms[i] : painted.find((piece) => listens(piece, who))?.id;
    return home ? [[who, home]] : [];
  }));
}
