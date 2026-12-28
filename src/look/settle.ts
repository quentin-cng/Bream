// A page or a sheet that comes new lays its buttons where the finger just was. The second half of a double tap, or a second try because
// nothing seemed to happen, is still meant for what stood there before. A touch anywhere else is meant: it is never lost, however soon.
const TWICE = 400; // ms from one half of a double tap to the other: up to 350 were seen
const GLANCE = 250; // ms: nobody has seen a new screen and answers it sooner
const LONG = 1000; // ms a screen has been there: from then on every touch is meant for it, whatever the clocks say
const NEAR = 60; // points

type Touch = { pageX?: number; pageY?: number; timestamp?: number; timeStamp?: number }; // a click in a browser writes it the other way

let last = { x: NaN, y: NaN, at: -Infinity }; // the last touch of a button
let turn = -Infinity; // when the screen changed after it

/** From now on the screen shows something else. */
export const turned = () => { turn = performance.now(); };

/** Whether this touch is still meant for the screen before. Every touch of a button is told here. */
export function settling({ pageX: x = NaN, pageY: y = NaN, timestamp, timeStamp }: Touch): boolean {
  // The touches' own clock: a phone that is busy hands them on late, but tells when they were.
  const at = timestamp ?? timeStamp ?? performance.now();
  const same = Math.hypot(x - last.x, y - last.y) < NEAR;
  const seen = performance.now() - turn;
  const early = same && seen < LONG && (at - last.at < TWICE || seen < GLANCE);
  last = { x, y, at };
  if (!early) turn = -Infinity;
  return early;
}
