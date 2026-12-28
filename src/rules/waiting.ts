import '../../modules/bream-island/game/steps.js';
import type { IslandState } from '../game/messages';

// Which steps are new is decided by the island's own steps.js, so that the app and the page never differ. It is a script of the page: it
// puts itself on globalThis.
type Book = NonNullable<IslandState['book']>;
const { Steps } = globalThis as unknown as { Steps: { credit(book: Book, total: number): { fresh: number } } };
const HAIR = 1e-6; // paint is poured in parts of a step: what their sum is beside a whole number by is no step (paper.js of the page has the same)

/**
 * The steps that wait for the island: those Health has beyond the book's count (`total` is all since `book.since`), and the bank when a
 * drawing can take it.
 */
export function waiting({ total, book, bank, canTake }: { total: number | null; book: Book | null; bank: number; canTake: boolean }): number {
  const fresh = book ? Steps.credit(book, total ?? 0).fresh : 0;
  return Math.floor(fresh + (canTake ? bank : 0) + HAIR);
}

/**
 * The drawing that is being painted, the oldest unfinished one: what it still misses once the waiting steps are on it, and whether they
 * finish it. `prices` are the steps of pieces.js by id. null: there is nothing to paint.
 */
export function nextPiece(state: { pieces: IslandState['pieces']; waiting: number }, prices: Record<string, number>): { id: string; missing: number; finishes: boolean } | null {
  let next: IslandState['pieces'][number] | undefined;
  for (const piece of state.pieces) {
    // Half a step short is painted, as in game.js.
    if (piece.paint <= prices[piece.id] - 0.5 && !(next && next.order < piece.order)) next = piece;
  }
  if (!next) return null;
  const left = prices[next.id] - next.paint - state.waiting;
  const finishes = left < 0.5;
  return { id: next.id, missing: finishes ? 0 : Math.ceil(left - HAIR), finishes };
}
