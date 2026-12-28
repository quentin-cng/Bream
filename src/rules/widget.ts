// What the widget and the lock screen are told of today: today.json, which ios/BreamWidget reads (Day.swift there). src/phone/outside.ts
// hands it over.
import type { IslandState } from '../game/messages';
import type { History } from '../health/historyStore';
import { goalOn, type Goal } from './goal';
import { nextPiece, waiting } from './waiting';

export type Today = {
  v: 1;
  day: string;
  at: number; // milliseconds since 1970
  steps: number | null; // null: none is to be seen, and no 0 is shown for that
  goal: number | null;
  gentle: boolean; // no numbers anywhere
  evening: boolean; // of the island
  drawing: { id: string; name: string; price: number; missing: number } | null; // the one that is painted
  words: Record<string, string>;
};

/** The words of src/words.ts: the block `widget`, and what the first screen says. */
export type Told = {
  widget: Record<string, string> & { unlinked: string; nothing: string };
  gentle(share: number): string;
  name(id: string): string;
};

type Asked = {
  now: number;
  history: Pick<History, 'status' | 'at' | 'days'>;
  goals: Goal[];
  gentle: boolean;
  island: IslandState | null;
  total: number | null; // Health's steps since the island's book began
  prices: Record<string, number>;
  words: Told;
};

/** null: Health has not answered yet, and what was told last still holds. */
export function todayOf({ now, history: { status, at, days }, goals, gentle, island, total, prices, words }: Asked): Today | null {
  // What was only kept from the last start knows nothing of the steps since.
  if (status === 'waiting' || status === 'error' || (status === 'asked' && at === null)) return null;
  const day = days[days.length - 1];
  // As on the first screen: with steps on any day, a today without one is 0.
  const steps = days.some((one) => one.steps !== null) ? Math.floor(day.steps ?? 0) : null;
  const goal = goalOn(day.date, goals);
  let drawing: Today['drawing'] = null;
  if (island) {
    const canTake = nextPiece({ pieces: island.pieces, waiting: 0 }, prices) !== null;
    const flows = waiting({ total, book: island.linked ? island.book : null, bank: island.bank, canTake });
    const next = nextPiece({ pieces: island.pieces, waiting: flows }, prices);
    if (next) drawing = { id: next.id, name: words.name(next.id), price: prices[next.id], missing: next.missing };
  }
  const walked = steps ?? 0;
  const { unlinked, nothing, ...said } = words.widget;
  return {
    v: 1, day: day.date, at: now, steps, goal, gentle, evening: island?.evening ?? false, drawing,
    words: {
      ...said,
      none: status === 'new' ? unlinked : nothing,
      sentence: words.gentle(goal === null ? Math.min(0.9, walked / 10000) : walked / goal),
      fresh: words.gentle(0), // for the day that begins at midnight
    },
  };
}
