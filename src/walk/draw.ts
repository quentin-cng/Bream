// The way of a walk as a drawing on a paper of any size: north up, fitted with a wide margin, smoothed.
// Without the place a spiral that winds further with every metre: a drawing that nobody takes for a map. Numbers only, no React.
import { thin } from './kept';
import type { Point } from './walker';

type Spot = [x: number, y: number];

const NEAR = 3; // points between two of the smoothed line
const SMALLEST = 80; // metres across the paper at least: a few steps do not fill it
const FULL = 5000; // metres of a spiral that fills its paper

/** The way on a paper `wide` × `high`, north up, with the same measure in both directions. */
export function fit(route: Point[], wide: number, high: number): Spot[] {
  const margin = 0.16 * Math.min(wide, high);
  const [wx, wy] = [wide - 2 * margin, high - 2 * margin];
  const squeeze = Math.cos((route[0][0] * Math.PI) / 180);
  const metres = route.map(([latitude, longitude]): Spot => [(longitude - route[0][1]) * 111_320 * squeeze, (route[0][0] - latitude) * 110_540]);
  const xs = metres.map(([x]) => x);
  const ys = metres.map(([, y]) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const each = Math.min(wx / Math.max(right - left, SMALLEST), wy / Math.max(bottom - top, (SMALLEST * wy) / wx));
  return metres.map(([x, y]) => [wide / 2 + (x - (left + right) / 2) * each, high / 2 + (y - (top + bottom) / 2) * each]);
}

/** Through every point, but round: first the little shaking of the place is evened out, then a curve runs from one to the next. */
export function smooth(spots: Spot[]): Spot[] {
  const calm = spots.filter((spot, i) => i === 0 || i === spots.length - 1 || Math.hypot(spot[0] - spots[i - 1][0], spot[1] - spots[i - 1][1]) > 1);
  if (calm.length < 2) return calm;
  const even = calm.map(([x, y], i): Spot => {
    const [before, after] = [calm[i - 1], calm[i + 1]];
    return before && after ? [(before[0] + 2 * x + after[0]) / 4, (before[1] + 2 * y + after[1]) / 4] : [x, y];
  });
  const out: Spot[] = [even[0]];
  for (let i = 0; i + 1 < even.length; i += 1) {
    const [a, b, c, d] = [even[Math.max(0, i - 1)], even[i], even[i + 1], even[Math.min(even.length - 1, i + 2)]];
    const steps = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / NEAR));
    for (let k = 1; k <= steps; k += 1) {
      const t = k / steps;
      const at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

/** A spiral from the middle outwards, as long as the metres say; a longer walk than fills the paper winds it tighter. */
export function spiral(metres: number, wide: number, high: number): Spot[] {
  const reach = Math.min(wide, high) * 0.36;
  const apart = reach / 5; // between two turns of a paper that is not yet full
  const long = Math.max(8, (metres * Math.PI * reach * reach) / apart / FULL);
  const gap = Math.min(apart, (Math.PI * reach * reach) / long);
  const from = 1.2 * Math.PI; // it begins beside the house, not under it
  const to = Math.sqrt(from * from + (4 * Math.PI * long) / gap);
  const spots: Spot[] = [];
  for (let turn = from; ; turn = Math.min(to, turn + NEAR / Math.max(4, (gap * turn) / (2 * Math.PI)))) {
    const out = (gap * turn) / (2 * Math.PI) + Math.sin(turn * 5.3) * gap * 0.07;
    spots.push([wide / 2 + out * Math.cos(turn), high / 2 + out * Math.sin(turn)]);
    if (turn >= to) return spots;
  }
}

/** The points of a drawing: the way where there is one, else the spiral. */
export function spotsOf(route: Point[], metres: number, wide: number, high: number): Spot[] {
  return route.length ? smooth(fit(thin(route), wide, high)) : spiral(metres, wide, high);
}

const at = ([x, y]: Spot) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** The line through the points, as an SVG path. */
export const line = (spots: Spot[]) => (spots.length ? `M${spots.map(at).join('L')}` : '');
