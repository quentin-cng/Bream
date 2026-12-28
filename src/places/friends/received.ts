// The cards one has received: listed in the app's save, newest first, their small pictures beside it (src/cards.ts).
import { cardPictures } from '../../cards';
import { keep, type Save } from '../../keep';
import { withCard } from '../../rules/card';
import { dayOf } from '../../rules/day';

/** Keeps a card that was opened and gives its id. small: the card as a picture, if the page cut one out; the first one that came stays. */
export function receive(text: string, small: string | null): string {
  const { cards, id } = withCard(keep.get().cards, text, dayOf(new Date()), Date.now().toString(36));
  if (small && !cardPictures.uri(id)) {
    try { cardPictures.keep(id, small); } catch (error) { console.warn('Bream could not keep the picture of a card', error); }
  }
  keep.set({ cards: [...cards] }); // a new list, so that what shows it looks again
  return id;
}

export const putAway = (id: string) => keep.set({ cards: keep.get().cards.filter((card) => card.id !== id) });

// A card that has left the save, put away or with « Tout effacer », takes its picture along.
let held: Save['cards'] | null = null;
keep.subscribe(() => {
  const { cards } = keep.get();
  if (cards === held) return;
  held = cards;
  cardPictures.sweep(cards.map((card) => card.id));
});
