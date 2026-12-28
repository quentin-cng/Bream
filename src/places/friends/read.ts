// The page of the island finds the code in a picture (modules/bream-island/game/read.js). Its answer comes back with the island's other
// messages: IslandPlace hands them to hearRead.
import { speak } from '../../game/speak';

export type Found = { text: string | null; small: string | null };

const WAIT = 12000; // the page gives up after about two seconds; this is for one that does not answer at all
let asked = 0;
let waiting: { id: number; done(found: Found): void } | null = null;

/** picture: a data: address. */
export function readCard(picture: string): Promise<Found> {
  const id = ++asked;
  return new Promise((done) => {
    const give = setTimeout(() => hearRead({ type: 'read', id }), WAIT);
    waiting = { id, done: (found) => { clearTimeout(give); done(found); } };
    speak({ type: 'read', id, picture });
  });
}

export function hearRead(message: { type: string; [key: string]: unknown }) {
  if (message.type !== 'read' || !waiting || message.id !== waiting.id) return;
  const { done } = waiting;
  waiting = null;
  const { text, small } = message;
  done({
    text: typeof text === 'string' ? text : null,
    small: typeof small === 'string' && small.startsWith('data:image/jpeg;base64,') ? small : null,
  });
}
