// Where things stand on this phone: the island above, what is read below it, the bar. In points from the top.
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const BAR = 52; // without what the phone keeps for itself at the bottom
const READ = 326; // the number of the day, its button and the three facts under it: seen without scrolling on a usual phone
const WALK = 190 + 24 + 41; // to the end of the line under the walk's button, and what the island's button in the bar stands out above it
const LEAST = 290; // for the clock, the greeting and the island on a small one, where the facts are cut and ask to be scrolled to
const PROMISE = 304; // what the first page says under its island, with its button and air for the rocks that hang below it

const START = 330; // what a page of the first start says under the island, with its button

export type Room = {
  width: number;
  height: number;
  head: number; // below the clock
  low: number; // where the first screen begins to be read
  bar: number; // how high the bar is
  foot: number; // air under what stands at the very bottom
  island: Hangs; // the first screen's, all of it
  near: Hangs; // of a walk, above its card
  over: Hangs; // above what a walk was
  hello: Hangs; // above the promise of the first start
  start: Hangs; // above the pages that follow it; they begin at its low
};
type Hangs = { top: number; bottom: number; low: number }; // low: from there the white of the page lies over it

/** Above the card of a walk that is over, once that card has been measured. */
export const above = (room: Room, card: number): Hangs => ({ top: room.head, bottom: room.height - card, low: room.height - card + 22 });

/** What the island keeps above that card at the least: the card may be so much lower than the screen below the clock. */
export const kept = (height: number) => (height >= 800 ? 230 : height >= 667 ? 170 : 120);

export function useRoom(): Room {
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return useMemo(() => {
    const head = Math.max(top, 14);
    const bar = BAR + Math.max(bottom, 10);
    const low = Math.round(Math.min(Math.max(head + LEAST, height - bar - READ), height - bar - WALK));
    const promise = PROMISE * Math.min(fontScale, 1.3); // it grows with the phone's letters
    const alone = Math.round(Math.max(head + 180, height - Math.max(bottom, 16) - promise));
    const page = Math.round(Math.max(head + 162, height - Math.max(bottom, 16) - START * Math.min(fontScale, 1.3)));
    const walk = Math.round(Math.max(head + 200, height - Math.max(bottom, 16) - 344));
    const done = Math.round(Math.max(head + 130, height - Math.max(bottom, 16) - 482));
    return {
      width, height, head, low, bar, foot: Math.max(bottom, 16),
      island: { top: head + 58, bottom: low - 50, low: low - 40 },
      near: { top: head + 40, bottom: walk, low: walk + 22 },
      over: { top: head, bottom: done, low: done + 72 },
      hello: { top: head + 16, bottom: alone, low: alone + 52 },
      start: { top: head + 52, bottom: page - 22, low: page },
    };
  }, [width, height, top, bottom, fontScale]);
}
