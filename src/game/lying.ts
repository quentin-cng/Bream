// Where the picture of the island lies, so that the living one comes exactly over it.
import type { Lies } from '../keep/save';

/** The picture's place on the screen, in points: what the camera shows of the island stands in the middle between top and bottom, 24 points from
 *  the sides at most. The page counts by the same rule: fit() in modules/bream-island/game/game.js. A picture that does not know where its frame
 *  lies is shown whole. */
export function lying({ w, h, lies }: { w: number; h: number; lies: Lies | null }, width: number, { top, bottom }: { top: number; bottom: number }) {
  const frame = lies ?? { x: 0, y: 0, w, h, unit: 1 };
  const most = Math.min((width - 48) / frame.w, (bottom - top) / frame.h);
  const zoom = lies ? Math.min(Math.max(most, 0.25), 1.45) : most;
  return {
    left: width / 2 - (frame.x + frame.w / 2) * zoom,
    top: (top + bottom) / 2 - (frame.y + frame.h / 2) * zoom,
    width: (w / frame.unit) * zoom,
    height: (h / frame.unit) * zoom,
  };
}
