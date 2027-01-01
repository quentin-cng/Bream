/** The drawings of one island. */
export type Isle = {
  pieces: { id: string; x: number; y: number; paint: number; order: number }[]; // paint: steps it has had
  shelf?: { id: string; paint: number; order: number }[]; // drawings that were put away: they come back as they were
};

/** What the page of the island tells of itself: of the island one is on, and of the others. Only the page writes it. */
export type IslandState = Isle & {
  isle?: string; // which one it is (modules/bream-island/game/isles.js); not there: the first
  isles?: Record<string, Isle>; // one's others, by that
  everywhere?: boolean; // all islands are open, to try them
  bank: number; // steps that no drawing has had yet
  walked: number; // all that the finger has walked
  seen: boolean; // a drawing of one's own has been placed
  linked: boolean; // Apple Health may be read
  finger: boolean; // the button that walks is there although Health is linked
  evening: boolean;
  big: boolean; // the large island to look at is shown
  book: { since: number; counted: number } | null; // modules/bream-island/game/steps.js
  who: string[]; // who lives there
  places: number; // free ones left
};

/** An island on a card that somebody sent. */
type IslandCard = { isle?: string; pieces: { id: string; x: number; y: number; paint: number }[] };

export type ToIsland =
  | { type: 'enter'; numbers: boolean } // the whole game, with its numbers or without
  // The island alone, between these points of the page. near: close by what is being painted. low: no small rock below it hangs down past that.
  // walks: on its legs, all of it, while a walk goes on; where there is no room for them, or for whoever wants less motion, it hangs near.
  // again: a walk is over; the drawing of that order is framed and its colour climbs from that paint to what it is now.
  | { type: 'show'; top: number; bottom: number; near?: boolean; walks?: boolean; low?: number; again?: { order: number; paint: number } }
  | { type: 'leave' } // it cannot be seen: it stands still
  | { type: 'link' }
  | { type: 'sounds'; on: boolean; air: boolean; steps: boolean } // what one wants to hear of it: modules/bream-island/game/sound.js
  | { type: 'sound'; name: 'find' } // one of the app itself, which has no player of its own
  | { type: 'lay'; id: string } // the first drawing, chosen in the first start
  | { type: 'try'; what: 'finger' | 'evening' | 'big' | 'isles'; on: boolean }
  | { type: 'renew' }
  | { type: 'visit'; island: IslandCard; title?: string } // title: on a paper at the top
  | { type: 'home' }
  | { type: 'read'; id: number; picture: string }; // picture: a data: address; the page looks for a card's code in it
