// The day outside, for the island: the same rule as modules/bream-island/game/clock.js and game.js, so that the app opens in the light in which
// the island will come. tests/rules-dark.test.cjs holds the two against each other.
import type { IslandState } from '../game/messages';

/** Whether it is dark, by the clock and the season of a place like France: the sun stands highest at a quarter to one, an hour later in summer
 *  time; a day has 12.2 hours, 3.9 more at midsummer and 3.9 less at midwinter. */
export function dark(at: Date): boolean {
  const newYear = new Date(at.getFullYear(), 0, 1);
  const summerTime = (newYear.getTimezoneOffset() - at.getTimezoneOffset()) / 60;
  const half = (12.2 + 3.9 * Math.cos((2 * Math.PI * ((at.getTime() - newYear.getTime()) / 864e5 - 171)) / 365)) / 2;
  const fromNoon = at.getHours() + at.getMinutes() / 60 - 12.75 - summerTime;
  return fromNoon < -half - 0.2 || fromNoon > half + 0.1;
}

/** Whether evening falls on that island: not before a drawing of one's own has been painted. A larger house counts from the start. */
export const eveningOn = (pieces: IslandState['pieces'], at: Date, table: { id: string; steps: number; on?: string }[]): boolean =>
  dark(at) && pieces.some((piece) => {
    const kind = table.find(({ id }) => id === piece.id);
    return kind !== undefined && piece.order >= 3 && (piece.paint > kind.steps - 0.5 || kind.on !== undefined);
  });
