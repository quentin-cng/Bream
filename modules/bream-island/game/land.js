// The island as one living mass, built from painted parts (../kit, cut by tools/studio/kit.mjs). Give it the places that hold something. It
// grows one lobed shore around them, made of round clods of earth. Painted clumps of grass hang over that shore, each chosen by the way
// the shore looks where it grows; under it hangs a wall of painted columns of rock, longest in the middle; a painted meadow lies over all.
// Works with any Canvas 2D: a page, or Node with canvaskit-wasm (tools/studio/island.mjs). Everything uneven belongs to the ground, not
// to the island: clods, columns, vines and flowers stay where they are while the land grows.
//
// Ground: a place is a square of side 1 around whole numbers (x to the lower right, y to the lower left). All sums are done on the
// ground seen from straight above and turned to the viewer: p = (x - y, x + y). On the screen that is (U * px, U / 2 * py), U being
// half the width of a place.
(() => {
  'use strict';

  const hash = (x, y, s) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const step = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));
  const turn = (a, b) => Math.abs(((a - b + 540) % 360) - 180); // between two ways of looking, in degrees
  function noise(x, y, s) {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [smooth(x - i), smooth(y - j)];
    return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
  }

  const GRID = 12; // points of the field in one unit

  // The clods of earth that make the shore: one in every mesh of a loose net that belongs to the ground. They are round on the screen, so
  // twice as deep as they are wide on the ground.
  const NET = 0.62;
  const clods = new Map();
  function clod(i, j) {
    const key = (i + 512) * 1024 + j + 512;
    let c = clods.get(key);
    if (!c) {
      const luck = (n) => hash(i, j, 101 + n);
      c = { i, j, x: (i + 0.5 + (luck(0) - 0.5) * 0.4) * NET, y: (j + 0.5 + (luck(1) - 0.5) * 0.4) * NET * 2, r: (0.44 + 0.44 * luck(2)) * NET, long: luck(3), luck: luck(4) };
      clods.set(key, c);
    }
    return c;
  }
  const within = (c, x, y) => c.r - Math.sqrt((x - c.x) ** 2 + ((y - c.y) / 2) ** 2); // how far inside a clod a point lies

  // The distance to one place, less the swelling, for the points of the grid round it: what is further out than this is outside for good, by whatever
  // sum follows. The places that lie still are asked for again at every picture while the land grows.
  const places = new Map();
  function placeAt(cx, cy, swell) {
    const key = `${cx},${cy},${swell}`;
    const known = places.get(key);
    if (known) return known;
    const away = 1 + swell + 0.7;
    const [left, top] = [Math.floor((cx - away) * GRID), Math.floor((cy - away) * GRID)];
    const side = Math.ceil(2 * away * GRID) + 2;
    const far = new Float32Array(side * side);
    for (let j = 0, n = 0; j < side; j += 1) {
      const dy = (top + j) / GRID - cy;
      for (let i = 0; i < side; i += 1, n += 1) {
        const dx = (left + i) / GRID - cx;
        const a = (Math.abs(dx + dy) - 1) * Math.SQRT1_2;
        const b = (Math.abs(dy - dx) - 1) * Math.SQRT1_2;
        far[n] = (a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : a > b ? a : b) - swell;
      }
    }
    const one = { left, top, side, far };
    if (Number.isInteger(cx) && Number.isInteger(cy)) { // one on its way is never in the same spot again
      if (places.size >= 80) places.clear();
      places.set(key, one);
    }
    return one;
  }

  // How deep inside the land of one part every point of the grid lies (below 0: outside), once the gaps between the places are filled in. That is
  // a closing: swell the places by `margin + close`, then shrink the result by `close`. Then its corners are rounded off.
  function closed(cells, { margin, close, round }) {
    const at = cells.map(({ x, y }) => [x - y, x + y]);
    const pad = 1.2 + margin + close;
    const i0 = Math.floor((Math.min(...at.map((p) => p[0])) - pad) * GRID);
    const j0 = Math.floor((Math.min(...at.map((p) => p[1])) - pad) * GRID);
    const w = Math.ceil((Math.max(...at.map((p) => p[0])) + pad) * GRID) - i0 + 1;
    const h = Math.ceil((Math.max(...at.map((p) => p[1])) + pad) * GRID) - j0 + 1;
    const swell = margin + close;
    const out = new Float32Array(w * h).fill(99); // distance to the places, less the swelling
    at.forEach(([cx, cy], n) => {
      const { left, top, side, far } = placeAt(cx, cy, swell);
      const less = (1 - (cells[n].grown ?? 1)) * (swell + 0.3); // one that goes in the midst of the sky shrinks there
      const [from, to] = [Math.max(0, left - i0), Math.min(w, left - i0 + side)];
      for (let j = Math.max(0, top - j0), end = Math.min(h, top - j0 + side); j < end; j += 1) {
        for (let i = from, n = j * w + from, k = (j + j0 - top) * side + from + i0 - left; i < to; i += 1, n += 1, k += 1) if (far[k] + less < out[n]) out[n] = far[k] + less;
      }
    });
    // Distance to the line where `values` cross 0, for every point whose value lies between `low` and 0; the line is far away and smooth, so one of its
    // points every fifth of a unit will do. The grid is done in tiles: the point of the line that is nearest to any place in a tile is hardly
    // further from the middle of the tile than the nearest one to that, so only a few have to be looked at for each place.
    const TILE = 8;
    const fromEdge = (values, low) => {
      const edge = new Map();
      const found = (x, y) => { const key = Math.floor(x * 5) * 4096 + Math.floor(y * 5); if (!edge.has(key)) edge.set(key, [x, y]); };
      for (let j = 0; j < h - 1; j += 1) {
        for (let i = 0; i < w - 1; i += 1) {
          const n = j * w + i;
          const a = values[n]; // plain numbers: a list for every point of the grid costs Safari a millisecond
          const r = values[n + 1];
          const d = values[n + w];
          if (a * r < 0) found((i0 + i + a / (a - r)) / GRID, (j0 + j) / GRID);
          if (a * d < 0) found((i0 + i) / GRID, (j0 + j + a / (a - d)) / GRID);
        }
      }
      const line = [...edge.values()];
      const [xs, ys] = [0, 1].map((k) => Float32Array.from(line, (p) => p[k]));
      const [nearX, nearY, away] = [new Float32Array(xs.length), new Float32Array(xs.length), new Float64Array(xs.length)];
      const wide = ((TILE - 1) / GRID) * Math.SQRT2 + 1e-4; // from corner to corner
      const far = new Float32Array(w * h);
      for (let top = 0; top < h; top += TILE) {
        const bottom = Math.min(h, top + TILE);
        for (let left = 0; left < w; left += TILE) {
          const right = Math.min(w, left + TILE);
          let some = 0; // points of the line to look at; none as long as no place here asks
          for (let j = top; j < bottom; j += 1) {
            const py = (j0 + j) / GRID;
            for (let i = left, n = j * w + left; i < right; i += 1, n += 1) {
              if (!(values[n] < 0 && values[n] > low)) continue;
              if (!some) {
                const [mx, my] = [(i0 + left + (TILE - 1) / 2) / GRID, (j0 + top + (TILE - 1) / 2) / GRID];
                let least = 1e9;
                for (let k = 0; k < xs.length; k += 1) { away[k] = Math.sqrt((xs[k] - mx) ** 2 + (ys[k] - my) ** 2); if (away[k] < least) least = away[k]; }
                for (let k = 0; k < xs.length; k += 1) if (away[k] <= least + wide) { nearX[some] = xs[k]; nearY[some] = ys[k]; some += 1; }
              }
              const px = (i0 + i) / GRID;
              let best = 1e18;
              for (let k = 0; k < some; k += 1) { const d = (nearY[k] - py) ** 2 + (nearX[k] - px) ** 2; if (d < best) best = d; }
              far[n] = Math.sqrt(best);
            }
          }
        }
      }
      return far;
    };
    const swollen = fromEdge(out, -Infinity);
    const deep = new Float32Array(w * h);
    for (let n = 0; n < deep.length; n += 1) deep[n] = out[n] >= 0 ? -close - out[n] : swollen[n] - close;
    // Rounding: what lies `round` inside, swollen again by as much. The sharp corners of the places go.
    const core = deep.map((v) => v - round);
    const beyond = fromEdge(core, -round - 0.6);
    for (let n = 0; n < deep.length; n += 1) if (core[n] < 0) deep[n] = core[n] > -round - 0.6 ? round - beyond[n] : -9;
    return { deep, w, h, i0, j0 };
  }

  // The cells in parts: what touches, even at a corner, is one. A little more than a place apart still is, for land springs past its place.
  const gapOf = (one, two) => Math.max(Math.abs(one.x - two.x), Math.abs(one.y - two.y));
  function partsOf(cells) {
    const left = [...cells];
    const parts = [];
    while (left.length) {
      const part = [left.shift()];
      for (const one of part) for (let i = left.length - 1; i >= 0; i -= 1) if (gapOf(one, left[i]) < 1.06) part.push(...left.splice(i, 1));
      parts.push(part);
    }
    return parts;
  }

  // The same for all of the land: each part is a land of its own, with the sky between them. Where a place on its way comes from one to another,
  // the gap between these two fills as it comes.
  function field(cells, o) {
    const parts = partsOf(cells);
    const lands = parts.map((part) => closed(part, o));
    let all = lands[0];
    if (parts.length > 1) {
      const [i0, j0] = ['i0', 'j0'].map((k) => Math.min(...lands.map((one) => one[k])));
      const [w, h] = [Math.max(...lands.map((one) => one.i0 + one.w)) - i0, Math.max(...lands.map((one) => one.j0 + one.h)) - j0];
      all = { deep: new Float32Array(w * h).fill(-9), w, h, i0, j0, apart: true };
      const lay = (one, k) => {
        for (let j = 0, n = 0; j < one.h; j += 1) {
          for (let i = 0, to = (j + one.j0 - j0) * w + one.i0 - i0; i < one.w; i += 1, n += 1, to += 1) {
            const [now, then] = [all.deep[to], one.deep[n]];
            if (then > now) all.deep[to] = k === 1 || then < -0.8 ? then : Math.max(now, -0.8) + (then - Math.max(now, -0.8)) * k;
          }
        }
      };
      lands.forEach((one) => lay(one, 1));
      parts.forEach((part, a) => parts.slice(a + 1).forEach((other) => {
        const near = 2 - Math.min(...part.flatMap((one) => other.map((two) => gapOf(one, two))));
        if (near > 0) lay(closed([...part, ...other], o), Math.min(1, near));
      }));
    }
    return all;
  }

  // How much further out the shore runs at a point of the ground, by its bumps. For the points of the grid it is reckoned once.
  const bump = (x, y, seed) => Math.max(0, noise(x * 0.8, y * 0.8, seed) - 0.5) * 0.7;
  const bumps = new Map();
  function bumpsOf(j, from, to, seed) {
    const key = seed * 4096 + j;
    let row = bumps.get(key);
    if (!row) bumps.set(key, row = new Float32Array(1024).fill(NaN)); // from 512 points to the left
    for (let i = from; i < to; i += 1) if (row[i + 512] !== row[i + 512]) row[i + 512] = bump(i / GRID, j / GRID, seed);
    return row;
  }

  // Which corners of a cell of the grid are land tells how the shore crosses it: from side to side, land to the right.
  const CROSS = [[], ['LT'], ['TR'], ['LR'], ['RB'], ['LT', 'RB'], ['TB'], ['LB'], ['BL'], ['BT'], ['TR', 'BL'], ['BR'], ['RL'], ['RT'], ['TL'], []];

  // The shore as closed loops with evenly spaced points that run clockwise on the screen: back, right, front, left. It is the outline of
  // all clods whose middle lies inside; a clod swells as the land reaches it. strips(x): the stretches of land there, each from its back to its front,
  // and of which piece of land it is, when there are more: pieces, from the back to the front, are { left, right, front }.
  function outline({ deep, w, h, i0, j0, apart }, { bite, seed }) {
    const depthAt = (x, y) => {
      const [i, j] = [Math.round(x * GRID) - i0, Math.round(y * GRID) - j0];
      return i < 0 || j < 0 || i >= w || j >= h ? -9 : deep[j * w + i];
    };
    const at = (x, y) => depthAt(x, y) + bump(x, y, seed);
    let land = new Float32Array(w * h);
    for (let j = 0, n = 0; j < h; j += 1) {
      const row = bumpsOf(j0 + j, i0, i0 + w, seed);
      for (let i = i0 + 512; i < i0 + 512 + w; i += 1, n += 1) { const v = deep[n] + row[i] - bite; land[n] = v > -0.5 ? v : -0.5; }
    }
    const used = [];
    for (let j = Math.floor(j0 / GRID / NET / 2); j * NET * 2 < (j0 + h) / GRID; j += 1) {
      for (let i = Math.floor(i0 / GRID / NET); i * NET < (i0 + w) / GRID; i += 1) {
        const c = clod(i, j);
        const inside = at(c.x, c.y);
        if (inside <= 0 || inside > 1.3) continue;
        const r = c.r * step(-0.04, 0.26, inside);
        if (r <= 0.02) continue;
        const one = { ...c, r, grown: r / c.r };
        used.push(one);
        const [i1, i2] = [Math.max(0, Math.floor((c.x - r) * GRID) - i0 - 2), Math.min(w - 1, Math.ceil((c.x + r) * GRID) - i0 + 2)];
        const [j1, j2] = [Math.max(0, Math.floor((c.y - 2 * r) * GRID) - j0 - 3), Math.min(h - 1, Math.ceil((c.y + 2 * r) * GRID) - j0 + 3)];
        for (let b = j1; b <= j2; b += 1) for (let a = i1; a <= i2; a += 1) land[b * w + a] = Math.max(land[b * w + a], within(one, (i0 + a) / GRID, (j0 + b) / GRID));
      }
    }
    if (!used.length) used.push({ ...clod(0, 0), x: (i0 + w / 2) / GRID, y: (j0 + h / 2) / GRID, grown: 1 }); // a lone place may lie between the clods
    land = filled(land, w, h);
    const next = new Map();
    const spot = new Map();
    for (let j = 0; j < h - 1; j += 1) {
      for (let i = 0; i < w - 1; i += 1) {
        const n = j * w + i;
        const corners = (land[n] > 0) | ((land[n + 1] > 0) << 1) | ((land[n + w + 1] > 0) << 2) | ((land[n + w] > 0) << 3);
        if (corners === 0 || corners === 15) continue; // all air, or all land
        const [a, b, c, d] = [land[n], land[n + 1], land[n + w + 1], land[n + w]];
        // Where the shore crosses a side: its top, bottom, left or right one.
        const cross = (side) => {
          const key = side === 'T' ? n * 2 : side === 'B' ? (n + w) * 2 : side === 'L' ? n * 2 + 1 : (n + 1) * 2 + 1;
          if (!spot.has(key)) {
            spot.set(key, side === 'T' ? [(i0 + i + a / (a - b)) / GRID, (j0 + j) / GRID] : side === 'B' ? [(i0 + i + d / (d - c)) / GRID, (j0 + j + 1) / GRID]
              : side === 'L' ? [(i0 + i) / GRID, (j0 + j + a / (a - d)) / GRID] : [(i0 + i + 1) / GRID, (j0 + j + b / (b - c)) / GRID]);
          }
          return key;
        };
        for (const [from, to] of CROSS[corners]) next.set(cross(from), cross(to));
      }
    }
    const loops = [];
    while (next.size) {
      let key = next.keys().next().value;
      const loop = [];
      while (next.has(key)) { loop.push(spot.get(key)); const to = next.get(key); next.delete(key); key = to; }
      const area = loop.reduce((sum, p, i) => { const q = loop[(i + 1) % loop.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
      if (loop.length > 12 && Math.abs(area) > 0.15) loops.push(spaced(rounded(loop.reverse())));
    }
    // Which piece of land a point of the grid belongs to. Only asked for where there are parts.
    const pieces = [];
    let label = null;
    if (apart) {
      const of = new Int16Array(w * h).fill(-1);
      for (let first = 0; first < land.length; first += 1) {
        if (land[first] <= 0 || of[first] >= 0) continue;
        const id = pieces.length;
        const piece = { id, left: 1e9, right: -1e9, front: -1e9, size: 0 };
        const todo = [first];
        of[first] = id;
        while (todo.length) {
          const n = todo.pop();
          const [x, y] = [(i0 + (n % w)) / GRID, (j0 + Math.floor(n / w)) / GRID];
          Object.assign(piece, { left: Math.min(piece.left, x), right: Math.max(piece.right, x), front: Math.max(piece.front, y), size: piece.size + 1 });
          for (const m of [n - 1, n + 1, n - w, n + w]) if (land[m] > 0 && of[m] < 0) { of[m] = id; todo.push(m); }
        }
        pieces.push(piece);
      }
      label = (x, y) => { const at = (Math.round(y * GRID) - j0) * w - i0; return Math.max(of[at + Math.floor(x * GRID)], of[at + Math.ceil(x * GRID)]); };
      pieces.sort((a, b) => a.front - b.front);
    }
    const strips = (x) => {
      const [g, out] = [x * GRID - i0, []];
      const i = Math.floor(g);
      if (i < 0 || i >= w - 1) return out;
      const [u, v] = [1 - g + i, g - i];
      for (let j = 1, n = w + i, last = land[i] * u + land[i + 1] * v, back = 0; j < h; j += 1, n += w) {
        const now = land[n] * u + land[n + 1] * v;
        if (last <= 0 && now <= 0) { last = now; continue; }
        const here = (j0 + j - 1 + last / (last - now)) / GRID;
        if (last <= 0 && now > 0) back = here;
        if (last > 0 && now <= 0) out.push(label ? [back, here, label(x, (back + here) / 2)] : [back, here]);
        last = now;
      }
      return out;
    };
    // How far inside the shore a point lies, roughly; less than 0 is off the land.
    const inside = (x, y) => {
      const i = Math.round(x * GRID) - i0;
      const j = Math.round(y * GRID) - j0;
      return i < 0 || j < 0 || i >= w || j >= h ? -9 : land[j * w + i];
    };
    return { loops, used, strips, inside, pieces };
  }

  // The earth fills every notch in the shore that is narrower than a disc of 2 points of the grid across the ground and 4 down it: swell the land by
  // the disc, then shrink it by as much. The disc is made of upright strokes: 4 points up and down in its middle, 3 beside that, 1 at its sides.
  // Round the land the grid is empty for more than that.
  function filled(land, w, h) {
    const [first, last] = [4 * w, land.length - 4 * w];
    const highest = (of, d, e) => { // of the points d rows above, d rows below and e rows below
      const to = new Float32Array(of.length).fill(-9);
      for (let n = first, a = n - d * w, b = n + d * w, c = n + e * w; n < last; n += 1, a += 1, b += 1, c += 1) {
        const v = of[a] > of[b] ? of[a] : of[b];
        to[n] = v > of[c] ? v : of[c];
      }
      return to;
    };
    const swell = (from) => {
      const one = highest(from, 1, 0); // 1 up and down
      const three = highest(one, 2, 0);
      const to = highest(three, 1, 1); // 4
      for (let n = 0; n < to.length; n += 1) {
        if (n < first + 2 || n >= last - 2) { to[n] = from[n]; continue; }
        let v = to[n];
        if (three[n - 1] > v) v = three[n - 1];
        if (three[n + 1] > v) v = three[n + 1];
        if (one[n - 2] > v) v = one[n - 2];
        if (one[n + 2] > v) v = one[n + 2];
        to[n] = v;
      }
      return to;
    };
    const flip = (of) => { for (let n = 0; n < of.length; n += 1) of[n] = -of[n]; return of; };
    return flip(swell(flip(swell(land)))); // to shrink the land is to swell what is not
  }

  const rounded = (loop) => loop.flatMap((p, i) => {
    const q = loop[(i + 1) % loop.length];
    return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]];
  });
  const GAP = 0.05; // between two points of a loop
  function spaced(loop) {
    const out = [loop[0]];
    let left = GAP;
    for (let i = 0; i < loop.length; i += 1) {
      let a = loop[i];
      const b = loop[(i + 1) % loop.length];
      let far = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (far >= left) { a = [a[0] + ((b[0] - a[0]) * left) / far, a[1] + ((b[1] - a[1]) * left) / far]; out.push(a); far -= left; left = GAP; }
      left -= far;
    }
    return out;
  }

  // What of the shore belongs to which clod, in the order of the shore: { c, from, span, points, normal }. from is the way its first point
  // looks, seen from the clod's middle (0 right, 90 to the viewer, 180 left, 270 away), span how far it goes round from there, in degrees.
  // normal is the way out of the land at each of its points.
  function stretches(loops, used) {
    if (!used.length) return [];
    const [mx, my, mr] = ['x', 'y', 'r'].map((k) => Float64Array.from(used, (c) => c[k]));
    return loops.map((points) => {
      const n = points.length;
      const near = (i) => points[(i + n) % n];
      const owner = points.map(([x, y]) => {
        let [best, id] = [1e9, 0];
        for (let i = 0; i < mr.length; i += 1) { const far = Math.abs(mr[i] - Math.sqrt((x - mx[i]) ** 2 + ((y - my[i]) / 2) ** 2)); if (far < best) { best = far; id = i; } } // within()
        return id;
      });
      const start = Math.max(0, owner.findIndex((id, i) => id !== owner[(i + n - 1) % n]));
      const parts = [];
      for (let i = 0; i < n;) {
        const id = owner[(start + i) % n];
        const c = used[id];
        const part = { c, from: null, span: 0, points: [], normal: [] };
        for (let last = 0; i < n && owner[(start + i) % n] === id; i += 1) {
          const at = start + i;
          const [x, y] = near(at);
          const way = (Math.atan2(y - c.y, x - c.x) * 180) / Math.PI;
          if (part.from === null) part.from = (way + 360) % 360; else part.span += ((way - last + 540) % 360) - 180;
          last = way;
          part.points.push([x, y]);
          const [[ax, ay], [bx, by]] = [near(at - 3), near(at + 3)]; // the shore runs clockwise: out of the land is to its left
          const long = Math.hypot(bx - ax, by - ay) || 1;
          part.normal.push([(by - ay) / long, (ax - bx) / long]);
        }
        parts.push(part);
      }
      return parts;
    });
  }

  let kit = {}; // the painted parts by group; from prepare

  // One of the painted parts that fits nearly best: `off` says how badly one fits, slack how much worse than the best it may be.
  const choose = (items, off, luck, slack = 0.4) => {
    const near = items.map((item) => [off(item), item]).sort((a, b) => a[0] - b[0]);
    const fit = near.filter(([far], i) => i < 5 && far < near[0][0] + slack);
    return near[Math.floor(luck * fit.length)][1];
  };
  const slope = (look) => clamp(-Math.cos((look * Math.PI) / 180) / (Math.sin((look * Math.PI) / 180) || 1e-3), -1, 1); // of a shore that looks this way

  // Whether a clump of grass hides the point (x, y) of the ground.
  function covers(one, px, py) {
    const { w, h, anchor, cover } = one.item;
    const u = (px - one.x) / one.scale;
    const across = u / w + anchor[0];
    if (across < 0 || across >= 1) return false;
    const row = cover[Math.floor((((py - one.y) / 2 / one.scale - one.lean * u) / h + anchor[1]) * cover.length)];
    return row !== undefined && row[Math.floor(across * row.length)] === '1';
  }
  // How badly its edge sticks out into the air: 0 to 1. Its inked lip may a little, the side that melts into the lawn hardly at all. shore: the
  // points of the shore round it, how far across and how far down.
  const strays = ({ item, x, y, scale, lean }, inside, [across, down]) => {
    const worst = [0.1 ** 2, 0.02 ** 2]; // less than this is nothing: below, where the steps begin
    let first = 0;
    for (let i = 0; i < item.rim.length; i += 1) {
      const [u, v, soft] = item.rim[i];
      const a = x + scale * u;
      const b = y + 2 * scale * (v + lean * u);
      if (inside(a, b) > (soft ? -0.03 : -0.1)) continue;
      let far = 1e9;
      // The nearest point of the shore is most often close to the one for the last step of the rim.
      for (let k = 0, at = first; k < across.length; k += 1, at = at + 1 < across.length ? at + 1 : 0) {
        const d = (a - across[at]) ** 2 + ((b - down[at]) / 2) ** 2;
        if (d < far) { far = d; if (d <= worst[soft]) { first = at; break; } } // another one sticks out further
      }
      if (far > worst[soft]) worst[soft] = far;
    }
    const [lip, side] = worst.map(Math.sqrt);
    return Math.max(item.look === 270 ? step(0.1, 0.2, lip) : step(0.15, 0.28, lip), step(0.02, 0.09, side));
  };

  // The turf along the shore, from the back to the front: { item, x, y: on the ground, scale, lean: how much it is slanted to follow the
  // shore, shown }. Straight pieces of edge lie only where the shore runs straight. Round every bend sit the round ones for the two ends of the
  // island: their edge goes from the top all round one side to the bottom, so one fits wherever the shore looks to that side, held at the point
  // of its edge that looks the same way. Of all that fit, those come first that hide the shore and do not hang in the air.
  const ROUND = 0.26; // how far from the middle of a round one it is held, in shares of its size
  const rounds = new Map();
  function isRound(item) {
    let is = rounds.get(item.look);
    if (is === undefined) rounds.set(item.look, is = Math.abs(Math.cos((item.look * Math.PI) / 180)) > 0.9);
    return is;
  }
  // The solid part of a round one ends in a bow, at its top and at its foot, so that it lies down into the lawn: the middle and the half width of that
  // bow, from the side of its lip, in shares of its width.
  const END = [0.2, 0.26];
  const kept = (item, u, v) => ((Math.max(0, (item.look > 90 ? u : 1 - u) - END[0])) / END[1]) ** 2 + ((v - 0.5) / 0.5) ** 2 < 1;
  const lookOf = ([a, b]) => (Math.atan2(2 * b, a) * 180) / Math.PI; // the ground is seen at half its depth
  const rim = ([x, y], [nx, ny], deep = 0.03) => [x - deep * nx, y - 2 * deep * ny]; // just inside the shore
  // A clump for the `points` of the shore, held at number `at` of them.
  function clump({ points, normal }, at, size, luck, inside, whole) {
    const [[x, y], [nx, ny]] = [points[at], normal[at]];
    const look = lookOf(normal[at]);
    const bend = turn(lookOf(normal[Math.max(0, at - 5)]), lookOf(normal[Math.min(normal.length - 1, at + 5)]));
    const [ax, ay] = [Math.cos((look * Math.PI) / 180), Math.sin((look * Math.PI) / 180)];
    // Where the shore looks away from us the lower side of a round one would lie in the lawn: a straight one does better there, but for the bends.
    const round = ay < -0.45 ? 34 + clamp(bend - 24, 0, 26) : 62;
    const along = [-ay, ax]; // the way of the shore on the screen
    // push: moved along the shore, or a round one off it. part: how much smaller, for a short stretch before a corner.
    const lay = (item, push, part) => {
      const back = item.look === 270;
      const scale = size * part * (back ? 1 - Math.min(0.35, bend / 160) : 1);
      const place = { item, x: x - (back ? 0.06 : 0.03) * nx, y: y - (back ? 0.13 : 0.04) * ny, scale, lean: 0 };
      if (!isRound(item)) return { ...place, x: place.x + push * along[0], y: place.y + 2 * push * along[1], lean: clamp(slope(look) - slope(item.look), -0.5, 0.5) };
      return { ...place, x: place.x + (item.anchor[0] - 0.5 - ROUND * ax) * item.w * scale + push * ax, y: place.y + 2 * ((item.anchor[1] - 0.5 - ROUND * ay) * item.h * scale + push * ay) };
    };
    const off = new Map(kit.grass.map((item) => [item, (isRound(item) ? 0.2 + Math.max(0, turn(item.look, look) - round) / 14 : Math.max(0, turn(item.look, look) - 12) / 24 + bend / 60) + (item.flowers && luck(1) < 0.7 ? 0.5 : 0)]));
    const first = choose(kit.grass, (item) => off.get(item), luck(0));
    const others = () => kit.grass.filter((item) => item !== first && off.get(item) < off.get(first) + 1.6).sort((a, b) => off.get(a) - off.get(b));
    const shore = [[], []];
    const [across, down] = whole;
    for (let k = 0; k < across.length; k += 1) if (Math.abs(across[k] - x) < 0.75 && Math.abs(down[k] - y) < 1.5) { shore[0].push(across[k]); shore[1].push(down[k]); }
    const rims = points.map((p, i) => rim(p, normal[i]));
    const bare = (laid) => { let n = 0; for (let k = 0; k < rims.length; k += 1) if (!covers(laid, rims[k][0], rims[k][1])) n += 1; return n / rims.length; };
    let best = { bad: 1e9 };
    const items = [first];
    for (const item of items) { // the others only when the first one does not fit well
      for (const [push, part] of isRound(item) ? [[0.02, 1], [0.06, 1], [0.1, 1]] : [[0, 1], [-0.1, 1], [0.1, 1], [-0.2, 1], [0.2, 1], [0, 0.6], [-0.12, 0.6], [0.12, 0.6]]) {
        // What costs most to know is asked last, and only of one that can still be the best.
        let bad = off.get(item) - off.get(first) + Math.abs(push) + 0.5 * (1 - part);
        if (bad >= best.bad) continue;
        const laid = lay(item, push, part);
        bad += bare(laid);
        if (bad >= best.bad) continue;
        bad += 1.5 * strays(laid, inside, shore);
        if (bad < best.bad) best = { ...laid, bad };
      }
      if (best.bad < 0.3) break;
      if (item === first) items.push(...others());
    }
    return best;
  }
  // lawn: how far the flat meadow goes: to just behind the outer edge of the grass, so that it looks out nowhere and there is no hole.
  // rest: nothing is on its way, so a clump is there or it is not.
  function turf(loops, inside, rest) {
    const grass = [];
    const all = loops.flatMap((parts) => parts.flatMap((part) => part.points));
    const whole = [0, 1].map((k) => Float64Array.from(all, (point) => point[k])); // how far across, and how far down
    const seen = (share) => (rest ? +(share > 0.5) : share);
    for (const { c, points, normal } of loops.flat()) {
      const far = [0];
      for (let i = 1; i < points.length; i += 1) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], (points[i][1] - points[i - 1][1]) / 2));
      const long = far.at(-1) + GAP;
      const n = Math.max(1, Math.round(long / 0.34));
      for (let i = 0; i < n; i += 1) {
        const [first, last] = [i, i + 1].map((k) => far.findIndex((v) => v >= (k / n) * far.at(-1)));
        const at = far.findIndex((v) => v >= ((i + 0.5) / n) * far.at(-1));
        const luck = (k) => (c.luck * (7 + 4 * k) + i * 0.37 + k * 0.21) % 1;
        const piece = { points: points.slice(first, last + 1), normal: normal.slice(first, last + 1) };
        grass.push({ ...clump(piece, at - first, 0.5 + 0.22 * luck(2), luck, inside, whole), shown: seen(step(0.02, 0.16, long / n)) });
      }
    }
    // Whether the shore lies bare here. Only the clumps that stand near by are asked.
    const rows = new Map();
    const stand = (one) => {
      if (one.shown <= 0.5) return;
      for (let row = Math.floor(one.y - 1.3); row <= Math.floor(one.y + 1.3); row += 1) { const here = rows.get(row); if (here) here.push(one); else rows.set(row, [one]); }
    };
    grass.forEach(stand);
    const open = (p, n, deep = 0.03) => {
      const x = p[0] - deep * n[0]; // rim()
      const y = p[1] - 2 * deep * n[1];
      const near = rows.get(Math.floor(y));
      if (near) for (let k = 0; k < near.length; k += 1) if (Math.abs(near[k].x - x) < 0.8 && covers(near[k], x, y)) return false;
      return true;
    };
    const lawn = loops.map((parts) => {
      const points = parts.flatMap((part) => part.points);
      const normal = parts.flatMap((part) => part.normal);
      const bare = points.map((p, i) => open(p, normal[i]));
      // A smaller clump for every longer stretch that is still bare, and for the short ones too where the sky is behind them.
      const start = Math.max(0, bare.indexOf(false));
      for (let i = 0; i < points.length; i += 1) {
        const run = [];
        for (; i < points.length && bare[(start + i) % points.length]; i += 1) run.push((start + i) % points.length);
        if (!run.length || (run.length < 3 && !(rest && normal[run[0]][1] < -0.3))) continue;
        const piece = { points: run.map((k) => points[k]), normal: run.map((k) => normal[k]) };
        const long = piece.points.reduce((sum, [x, y], k) => { const [a, b] = piece.points[Math.max(0, k - 1)]; return sum + Math.hypot(x - a, (y - b) / 2); }, 0);
        const middle = Math.floor(run.length / 2);
        const [x, y] = piece.points[middle];
        const luck = (k) => hash(Math.round(x * 6), Math.round(y * 3), 300 + k);
        grass.push({ ...clump(piece, middle, clamp(long * 1.5, 0.34, 0.66), luck, inside, whole), shown: rest ? 1 : step(0.06, 0.16, long) });
        stand(grass.at(-1));
      }
      const reach = points.map((p, i) => { for (let out = 0.15; out > -0.14; out -= 0.03) if (!open(p, normal[i], -out)) return out - 0.025; return 0; });
      const n = points.length;
      return points.map((p, i) => rim(p, normal[i], -(reach[(i + n - 1) % n] + reach[i] + reach[(i + 1) % n]) / 3));
    });
    // A round clump melts into the lawn on its inner side. Where the upper end of that side stands in the air, at a corner between two clumps, it
    // would end in a cut: a tuft hides it.
    const tufts = [];
    for (const { item, x, y, scale, lean } of rest ? grass : []) {
      if (!isRound(item)) continue;
      const cut = item.rim.filter(([, v, soft]) => soft && v < 0).map(([u, v]) => [x + scale * u, y / 2 + scale * (v + lean * u)]).filter(([a, b]) => inside(a, 2 * b) < 0
        && !(rows.get(Math.floor(2 * b)) || []).some((one) => (one.item !== item || one.x !== x) && Math.abs(one.x - a) < 0.8 && covers(one, a, 2 * b)));
      if (!cut.length) continue;
      const [high, low] = [Math.min(...cut.map(([, b]) => b)), Math.max(...cut.map(([, b]) => b))];
      const luck = hash(Math.round(x * 9), Math.round(y * 5), 400);
      tufts.push({ item: kit.tuft[Math.floor(luck * kit.tuft.length)], x: cut.reduce((sum, [a]) => sum + a, 0) / cut.length, y: low + 0.03, scale: clamp((low - high + 0.06) / 0.09, 0.8, 1.25), flip: (luck * 50) % 1 < 0.5 });
    }
    return { grass: grass.sort((a, b) => a.y - b.y), lawn, tufts };
  }

  // The rock under the shore, one solid mass that narrows to a point: blocks side by side under the turf; behind them a second row and a third, that
  // look out below. { item, x: its left side, y, wide, tall, row: 0 to 2, low: its lower edge, at: where the shore is above it, near }, all in units of U
  // on the screen, from the back to the front. The upper edge of a block lies under the lawn, or behind the rows before it.
  // Rock is wild: the seams between the blocks lie at uneven places, a block is short or long, and none has the outline of the two before it. Yet
  // all of it is one wedge: the broken end of each block runs down towards the point of the island.
  const STEP = 0.5;
  const REACH = [[0.44, 0.1, 0.07], [0.5, 0.2, 0.15], [0.46, 0.44, 0.25]]; // how far down a row goes at both ends, and how much more in the middle: on any island, and for every unit it is wide to one side
  const FLANK = 1.1; // how steep the sides of the mass are: a notch in the shore that is steeper is filled from behind

  // How far down the screen the rock reaches at px, for what comes out from behind it.
  function under(px, rock) {
    let deepest = -1e9;
    for (const { low } of rock) {
      if (px < low[0][0] || px > low.at(-1)[0]) continue;
      const at = ((px - low[0][0]) / (low.at(-1)[0] - low[0][0])) * (low.length - 1);
      const i = Math.min(low.length - 2, Math.floor(at));
      deepest = Math.max(deepest, low[i][1] + (low[i + 1][1] - low[i][1]) * (at - i));
    }
    return deepest;
  }

  function columns({ strips, used }, { left, right }) {
    const [middle, half] = [(left + right) / 2, Math.max(0.5, (right - left) / 2)];
    const reach = (x, row) => REACH[row][0] + (REACH[row][1] + REACH[row][2] * half) * (1 - clamp(Math.abs(x - middle) / half, 0, 1)) ** 0.9;
    const known = new Map();
    const land = (x) => { const key = Math.round(x * 100); if (!known.has(key)) known.set(key, strips(key / 100)); return known.get(key); };
    const seam = (n, row) => (n / 2 + 0.6 * (hash(n, row, 31) - 0.5)) * STEP;
    const between = (n, m, row, over) => [(seam(n, row) + seam(m, row)) / 2, seam(m, row) - seam(n, row) + over];
    const fall = (one, wide, tall, x, to) => 0.9 * Math.abs((one.tilt * tall * one.w) / (wide * one.h) + 0.7 * clamp((2 * (x - to)) / half, -1, 1)); // how badly its lower edge fits the wedge
    // How far it is pulled out of the shape it was painted in: a tall one may be made slim, a low one drawn out looks as if it dripped.
    const pulled = (one, wide, tall) => { const far = Math.log((tall * one.w) / (wide * one.h)); return 0.9 * Math.abs(far) + 3 * Math.max(0, Math.abs(far) - (far > 0 && one.h > 0.7 * one.w ? 0.8 : 0.4)); };
    const again = (one) => (out.slice(-2).some(({ item }) => item === one) ? 1 : 0);
    const steps = Array.from({ length: Math.ceil(((right - left) / STEP) * 2) + 2 }, (_, i) => Math.floor(left / STEP) * 2 + i);
    const block = (item, x, y, wide, tall, more) => ({ item, x: x - wide / 2, y, wide, tall, ...more, low: (more.flip ? [...item.low].reverse() : item.low).map((down, i) => [x - wide / 2 + (wide * i) / (item.low.length - 1), y + down * tall]) });
    // Where the shore runs straight on, one broad block hangs under two steps of it; where it climbs, a narrow one under each.
    const on = (x, y, far) => land(x).find(([, to]) => Math.abs(to - y) < 0.35 + 0.9 * Math.abs(far));
    const straight = (x, y) => [-0.5, -0.25, 0.25, 0.5].every((dx) => on(x + dx, y, dx));
    const out = [];
    for (const n of steps) {
      const [mine] = between(n, n + 1, 0, 0);
      for (const strip of land(mine)) {
        const odd = Math.abs(n % 2);
        const [next] = between(n + 1 - 2 * odd, n + 2 - 2 * odd, 0, 0);
        const other = on(next, strip[1], next - mine);
        const both = other && straight(mine, strip[1]) && straight(next, other[1]);
        if (both && odd) continue;
        const [x0, broad] = both ? between(n, n + 2, 0, 0.12) : between(n, n + 1, 0, 0.2);
        const [back, y] = (both && on(x0, strip[1], x0 - mine)) || strip;
        const c = used.reduce((best, one) => { const far = Math.abs(within(one, x0, y)); return far < best[0] ? [far, one] : best; }, [1e9, used[0]])[1];
        const luck = (k) => hash(n * 31 + c.i, c.j, 200 + k);
        let wide = broad;
        // Its upper edge must lie under one piece of land in all its width: where that is too short it moves in, or gets narrower.
        const near = (x) => land(x).find(([from, to]) => from < y - 0.02 && to > back + 0.02 && Math.abs(to - y) < 1.1);
        let [x, a, b, from, to] = [x0];
        for (let i = 0; i < 9; i += 1) {
          [a, b] = [near(x - 0.46 * wide), near(x + 0.46 * wide)];
          if (a && b) {
            [from, to] = [Math.max(back, a[0], b[0]) + 0.06, Math.min(y, a[1], b[1]) - 0.06];
            if (from < to) break;
          }
          if (!a !== !b && i < 5) x += a ? -0.05 : 0.05; else wide *= 0.8;
        }
        if (!(from < to) || wide < 0.18) continue;
        const look = (Math.atan2(2 * 0.92 * wide, a[1] - b[1]) * 180) / Math.PI;
        const top = Math.max(from, to - 0.04) / 2;
        // Short where the land is thin, or only just comes out; and a narrow one is no fang.
        const tall = y / 2 - top + Math.min(1.4 * wide, reach(x, 0) * (0.7 + 0.5 * luck(2))) * step(0, 0.34, (y - back) / 2);
        // As near as can be to how it was painted, so that its planes and lines are not pulled out of shape.
        const item = choose(kit.rock, (one) => turn(one.look, look + (40 * (middle - x)) / half) / 45 + Math.abs(Math.log(wide / one.w)) + pulled(one, wide, tall) + (one.rare || 0) + again(one) + fall(one, wide, tall, x, middle), luck(1), 0.15);
        out.push(block(item, x, top, wide, tall, { row: 0, near: y, at: [x, y / 2], luck: luck(3) }));
      }
    }
    // The rows behind hang from the land that is furthest to the front. Their lower ends make the flanks of the mass and its point.
    const shore = [];
    for (let x = left; x < right; x += 0.06) if (land(x).length) shore.push([x, land(x).at(-1)[1] / 2, reach(x, 1), reach(x, 2)]);
    const deepest = Math.max(...shore.map(([, y, , deep]) => y + deep));
    const pull = shore.map(([, y, , deep]) => Math.exp(7 * (y + deep - deepest)));
    const keel = shore.reduce((sum, [x], i) => sum + x * pull[i], 0) / pull.reduce((sum, v) => sum + v, 0); // over the point
    for (const row of [1, 2]) {
      const before = out.slice();
      const covered = (x) => { const strip = land(x).at(-1); return strip ? Math.max(strip[1] / 2 - 0.04, under(x, before)) : -1e9; };
      for (const n of steps) {
        if (Math.abs(n % 2) !== row % 2) continue;
        const luck = (k) => hash(n * 31, row, 240 + k);
        let [x, wide] = between(n, n + 2, row, 0.16);
        const last = row === 2 && Math.abs(x - keel) <= wide / 2; // the point of it all: broad above, and it narrows
        if (last) wide *= 1.35;
        const flank = shore.reduce((most, [at, y, ...deep]) => Math.max(most, y + deep[row - 1] - FLANK * Math.abs(x - at)), -1e9);
        const end = Math.min(flank, deepest - 0.3 * (2 - row) - 0.3 * row * Math.abs(x - keel)) - 0.2 * luck(2);
        const cover = [-0.48, -0.32, -0.16, 0, 0.16, 0.32, 0.48].map((share) => covered(x + share * wide));
        const hidden = Math.min(...cover) - 0.06;
        if (hidden < -1e8 || end < [...cover].sort((a, b) => a - b)[4] + 0.05) continue; // it would hardly show
        const { item, flip } = choose(kit.both, ({ item: one, flip }) => Math.abs(Math.log(wide / one.w)) + 1.5 * Math.max(0, Math.log(((end - hidden) * one.w) / (wide * one.h))) 
          + (last ? 1.5 * (1 - one.keel) + Math.abs(one.tilt) : again(one) + (one.rare || 0) + fall({ ...one, tilt: flip ? -one.tilt : one.tilt }, wide, (wide * one.h) / one.w, x, keel)), luck(1), 0.15);
        const roof = Math.max(...[-0.46, 0, 0.46].map((share) => land(x + share * wide).at(-1)[0] / 2)) + 0.05; // the land above it begins there
        const top = Math.min(hidden, Math.max(roof, end - (wide * item.h) / item.w));
        out.push(block(item, x, top, wide, end - top, { row, flip, near: -100 * row + x * 0.01, at: [x, land(x).at(-1)[1] / 2], luck: luck(3) }));
      }
    }
    // Where a slot of sky is left between two blocks, one more closes it from behind.
    const line = [];
    for (let x = left + 0.05; x < right; x += 0.05) line.push([x, land(x).length ? Math.max(land(x).at(-1)[1] / 2, under(x, out)) : -1e9]);
    const from = (list) => { let deep = -1e9; return list.map(([, y]) => { deep = Math.max(deep - 0.1, y); return deep; }); }; // the slope down from the side
    const [one, two] = [from(line), from([...line].reverse()).reverse()];
    const slot = line.map(([, y], i) => (y > -1e8 ? Math.min(one[i], two[i]) - y : 0));
    for (let i = 0; i < line.length; i += 1) {
      const first = i;
      while (i < line.length && slot[i] > 0.1) i += 1;
      if (i === first) continue;
      const part = line.slice(first, i);
      const [x, wide] = [(part[0][0] + part.at(-1)[0]) / 2, part.at(-1)[0] - part[0][0] + 0.36];
      const top = Math.min(...part.map(([, y]) => y)) - 0.08;
      const end = part.reduce((sum, [, y], k) => sum + y + slot[first + k], 0) / part.length + 0.04;
      const { item, flip } = choose(kit.both, ({ item: stone }) => pulled(stone, wide, end - top) + (stone.rare || 0), hash(first, 7, 260), 0.15);
      out.push(block(item, x, top, wide, end - top, { row: 2, flip, near: -300 + x * 0.01, at: [x, land(x).at(-1)?.[1] / 2 || top], luck: 1 }));
    }
    return out.sort((one, two) => one.near - two.near);
  }

  // The island around these cells ({ x, y }, whole or on their way). margin: grass around the places. close: how wide a gap is still
  // filled. round: how round its corners are. bite: how deep the shore cuts in between two clods.
  function shape(cells, options = {}) {
    const o = { margin: 0.14, close: 0.9, round: 0.45, bite: 0.15, seed: 3, ...options };
    const ground = field(cells, o);
    // How deep inside the land a point (x - y, x + y) lies.
    const depth = (px, py) => {
      const [i, j] = [Math.round(px * GRID), Math.round(py * GRID)];
      const [a, b] = [i - ground.i0, j - ground.j0];
      return a < 0 || b < 0 || a >= ground.w || b >= ground.h ? -9 : ground.deep[b * ground.w + a];
    };
    const { loops, used, strips, inside, pieces } = outline(ground, o);
    const bounds = { left: 1e9, right: -1e9, back: 1e9, front: -1e9, tip: -1e9 }; // units of U across, units of U down the screen
    for (const [x, y] of loops.flat()) {
      bounds.left = Math.min(bounds.left, x); bounds.right = Math.max(bounds.right, x);
      bounds.back = Math.min(bounds.back, y / 2); bounds.front = Math.max(bounds.front, y / 2);
    }
    // Each piece of land has its own rock, one that lies further to the front before the others.
    const rock = pieces.length < 2 ? columns({ strips, used }, bounds) : pieces.filter(({ size }) => size > 30).flatMap(({ id, left, right }, i) => columns({ strips: (x) => strips(x).filter((strip) => strip[2] === id), used }, { left, right })
      .map((one) => ({ ...one, near: one.near + 1000 * i })));
    for (const { low } of rock) for (const [, y] of low) bounds.tip = Math.max(bounds.tip, y);
    // Vines and roots that hang from under the grass, on rock that others leave in sight: { item, x, y: units on the screen, scale, flip, near }.
    // A root holds on to the rock, a vine may dangle a little way below it.
    const vines = rock.filter(({ row, luck }) => !row && luck < 0.42).flatMap((one) => {
      const { luck, at: [shore, y], wide, near } = one;
      const x = shore + wide * 0.3 * (((luck * 37) % 1) - 0.5);
      const scale = 0.8 + 0.25 * ((luck * 53) % 1);
      const room = under(x, [one]) - y;
      if (rock.some((other) => other.near > near && x > other.x - 0.04 && x < other.x + other.wide + 0.04 && other.y < y + 0.4 * room && other.y + other.tall > y + 0.2)) return [];
      const items = [...kit.vine.filter((item) => item.h * scale < room + 0.28), ...kit.root.filter((item) => item.h * scale < room)];
      if (!items.length) return [];
      return [{ item: items[Math.floor(((luck * 71) % 1) * items.length)], x, y: y + 0.04, scale, flip: (luck * 100) % 2 < 1, near }];
    });
    const { grass, lawn, tufts } = turf(stretches(loops, used), inside, cells.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y)));
    const outer = { ...bounds }; // with the grass that hangs over
    for (const { item: { w, h, anchor: [ax, ay] }, x, y, scale, lean } of grass) {
      const slant = (Math.abs(lean) * w * scale) / 2;
      outer.left = Math.min(outer.left, x - w * ax * scale); outer.right = Math.max(outer.right, x + w * (1 - ax) * scale);
      outer.back = Math.min(outer.back, y / 2 - h * ay * scale - slant); outer.front = Math.max(outer.front, y / 2 + h * (1 - ay) * scale + slant);
    }
    for (const { y, scale } of tufts) outer.back = Math.min(outer.back, y - 0.12 * scale);
    outer.tip = Math.max(outer.front, outer.tip);
    return { loops, lawn, rock, vines, clumps: grass, tufts, bounds, outer, depth, inside, under: (px) => under(px, rock) };
  }

  // lawn: { image, across, back }, parts: what kit.json says of each with its image: { image, width, height } in both. make(width, height)
  // gives an empty picture: { ctx, image }, or { ctx, image() } in Node. Call it once, before shape and draw. Back come also the tufts of grass and the
  // mossy stones for both sides of a fall, for the game to put where it needs them.
  const INK = 'rgb(62,36,30)'; // of the lines, and of the shades
  function prepare({ lawn, parts, under = 'rgba(44,78,44,0.76)', edge = 'rgba(84,88,30,0.13)' }, make) {
    kit = {}; // not Object.groupBy: the web view of an Android 13 that had no update has no such thing
    for (const part of parts) (kit[part.group] ||= []).push(part);
    // tilt: how much lower the right half of a block's broken end lies than its left, for its width. keel: how much lower its middle than its
    // sides, in shares of its height. Those in the shade behind may be turned round.
    for (const item of [...kit.rock, ...kit.deep]) {
      const half = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
      item.tilt = ((half(item.low.slice(5)) - half(item.low.slice(0, 4))) * item.h * 2) / item.w;
      item.keel = half(item.low.slice(3, 6)) - half([item.low[0], item.low[8]]);
    }
    kit.both = kit.deep.flatMap((item) => [{ item }, { item, flip: true }]);
    // The edge of what a clump of grass covers, from the point it is held by, and whether it melts away there (1) or ends in its lip (0).
    for (const item of kit.grass) {
      if (isRound(item)) item.cover = item.cover.map((row, j) => [...row].map((v, i) => (kept(item, (i + 0.5) / row.length, (j + 0.5) / item.cover.length) ? v : '0')).join(''));
      const full = (i, j) => item.cover[j]?.[i] === '1';
      const [di, dj] = [-Math.round(Math.cos((item.look * Math.PI) / 180)), -Math.round(Math.sin((item.look * Math.PI) / 180))]; // away from where it looks
      item.away = [di, dj];
      item.rim = item.cover.flatMap((row, j) => [...row].flatMap((_, i) => (full(i, j) && !(full(i - 1, j) && full(i + 1, j) && full(i, j - 1) && full(i, j + 1))
        ? [[((i + 0.5) / row.length - item.anchor[0]) * item.w, ((j + 0.5) / item.cover.length - item.anchor[1]) * item.h, full(i + di, j + dj) ? 0 : 1]] : [])));
    }
    const page = (item, draw) => {
      const { ctx, image } = make(item.width, item.height);
      draw(ctx);
      return typeof image === 'function' ? image() : image;
    };
    // crisp: only what is solid in the picture, with a clean edge where the rest melts away.
    const veil = (items, colour, crisp = false) => new Map(items.map((item) => {
      const tinted = page(item, (ctx) => {
        ctx.drawImage(item.image, 0, 0);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = colour;
        ctx.fillRect(0, 0, item.width, item.height);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = '#000'; // CanvasKit, in the tools, draws pictures as clear as the last fill
        if (crisp) for (let i = 0; i < 12; i += 1) ctx.drawImage(item.image, 0, 0);
        if (crisp && isRound(item)) {
          const [side, w, h] = [item.look > 90 ? 0 : 1, item.width, item.height]; // of its lip
          ctx.globalCompositeOperation = 'destination-out'; // what lies beyond the bow
          ctx.beginPath();
          ctx.ellipse(Math.abs(side - END[0]) * w, h / 2, END[1] * w, h / 2, 0, -Math.PI / 2, Math.PI / 2, side === 1);
          ctx.lineTo((1 - side) * w, h);
          ctx.lineTo((1 - side) * w, 0);
          ctx.closePath();
          ctx.fill();
        }
      });
      if (!crisp) return [item, tinted];
      const firm = page(item, (ctx) => { ctx.fillStyle = '#000'; for (let i = 0; i < 6; i += 1) ctx.drawImage(tinted, 0, 0); });
      if (tinted?.getContext) tinted.width = tinted.height = 0; // Safari would keep it for long
      return [item, firm];
    }));
    // The rock furthest in lies in the blue shade of the island.
    return { lawn, dark: veil(kit.deep, 'rgba(62,56,92,0.2)'), firm: veil(kit.grass, 'rgba(0,0,0,0)', true), edge, under: veil(kit.grass, under, true), shade: veil(kit.grass, INK, true), tufts: kit.tuft, banks: [kit['bank-left'], kit['bank-right']] };
  }

  const lay = (ctx, image, x, y, wide, tall, flip) => {
    if (!flip) { ctx.drawImage(image, x, y, wide, tall); return; }
    ctx.save();
    ctx.translate(x + wide, y);
    ctx.scale(-1, 1);
    ctx.drawImage(image, 0, 0, wide, tall);
    ctx.restore();
  };
  // A part held by its anchor. lean slants it: how far its right side is lower than its left. bow bends its top to the left, as the wind does.
  function put(ctx, item, x, y, k, { flip = false, lean = 0, bow = 0, image = item.image } = {}) {
    ctx.save();
    ctx.transform(flip ? -k : k, k * lean, k * bow, k, x, y);
    ctx.drawImage(image, -item.w * item.anchor[0], -item.h * item.anchor[1], item.w, item.h);
    ctx.restore();
  }

  // Draws a shape on an empty picture of its own (its shades fall on what is there already, never on the sky). art: from prepare.
  // view: { U, ox, oy: where the middle of place (0, 0) is }.
  function draw(ctx, art, form, { U, ox, oy }) {
    const spot = (x, y) => [ox + x * U, oy + y * U];
    const shore = () => {
      ctx.beginPath();
      for (const points of form.lawn) { points.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](ox + px * U, oy + (py / 2) * U)); ctx.closePath(); }
    };
    ctx.lineJoin = 'round';

    // The rock with what hangs over it, from the back to the front.
    for (const one of [...form.rock, ...form.vines].sort((a, b) => a.near - b.near)) {
      if (one.low) lay(ctx, one.row === 2 ? art.dark.get(one.item) : one.item.image, ...spot(one.x, one.y), one.wide * U, one.tall * U, one.flip);
      else put(ctx, one.item, ...spot(one.x, one.y), U * one.scale, one);
    }

    // Under every clump of grass hangs a second one in deep green.
    for (const { item, x, y, scale, lean, shown } of form.clumps) {
      if (item.look === 270) continue;
      const [sx, sy] = spot(x, y / 2);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.17 * shown;
      for (const down of [0.06, 0.09, 0.125]) put(ctx, item, sx + 0.25 * down * U, sy + down * U, U * scale, { lean, image: art.shade.get(item) });
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = shown;
      put(ctx, item, sx + 0.012 * U, sy + 0.042 * U, U * scale * 0.985, { lean, image: art.under.get(item) });
    }
    ctx.globalAlpha = 1;

    // The meadow, a little deeper in colour towards its edge.
    shore();
    ctx.save();
    ctx.clip();
    const { image, width, height, across, back } = art.lawn;
    const high = ((across * height) / width) * U;
    // Broader land goes on in the same painting, turned round: so its edges meet. It reaches a little under the middle one, or a hairline would show.
    for (const side of [-1, 1]) {
      if (Math.max(-form.bounds.left, form.bounds.right) <= across / 2) break;
      ctx.save();
      ctx.translate(ox + side * (across * U - 2), oy + back * U);
      ctx.scale(-1, 1);
      ctx.drawImage(image, (-across / 2) * U, 0, across * U, high);
      ctx.restore();
    }
    ctx.drawImage(image, ox - (across / 2) * U, oy + back * U, across * U, high);
    ctx.strokeStyle = art.edge;
    for (const wide of [0.14, 0.32, 0.56]) { ctx.lineWidth = wide * U; ctx.stroke(); }
    ctx.restore();

    // The grass over that edge, each clump with its shade. The side of it that melts away does so into the land, never into the air.
    for (const { item, x, y, scale, lean, shown } of form.clumps) {
      const [sx, sy] = spot(x, y / 2);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.24 * shown;
      if (item.look !== 270) for (const down of [0.02, 0.045]) put(ctx, item, sx + 0.25 * down * U, sy + down * U, U * scale, { lean, image: art.shade.get(item) });
      ctx.globalAlpha = shown;
      put(ctx, item, sx, sy, U * scale, { lean });
      ctx.globalCompositeOperation = 'source-over';
      put(ctx, item, sx, sy, U * scale, { lean, image: art.firm.get(item) });
    }

    for (const { item, x, y, scale, flip } of form.tufts) put(ctx, item, ...spot(x, y), U * scale, { flip });

    // Last, and behind it all, a line of ink round the meadow and round the side of each clump that melts away: it shows against the sky at a corner
    // where two clumps just do not meet.
    ctx.globalCompositeOperation = 'destination-over';
    for (const { item, x, y, scale, lean, shown } of form.clumps) {
      const [sx, sy] = spot(x, y / 2);
      ctx.globalAlpha = shown;
      put(ctx, item, sx + 0.01 * item.away[0] * U, sy + (0.01 * item.away[1] - 0.005) * U, U * scale, { lean, image: art.shade.get(item) });
    }
    ctx.globalAlpha = 1;
    shore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.022 * U;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  // What of the land stands in front of water that leaves it at `lip` ({ x, y: units of U on the screen, slope, half: half its width }), as plain
  // shapes on an empty picture. Not the shore it falls from: the water runs over that. lawn: outlines of the lawn in front of it.
  const beforeFall = ({ x: lx, y: ly, slope, half }) => (x, y) => y > ly + slope * clamp(x - lx, -half, half) + 0.2;
  function front(ctx, form, { U, ox, oy }, fall, lawn) {
    const before = beforeFall(fall);
    const fill = (loops, down) => {
      ctx.beginPath();
      for (const points of loops) { points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](ox + x * U, oy + y * down * U)); ctx.closePath(); }
      ctx.fill();
    };
    // A rock hides the water only where the lawn lies over its top. Of any other the upper edge is to be seen, straight as it was cut out: there the
    // water runs down over it.
    const bare = ({ x, y, wide }) => [-0.9, -0.45, 0, 0.45, 0.9].some((share) => { const at = fall.x + share * fall.half; return at > x && at < x + wide && form.inside(at, 2 * y) < 0; });
    for (const one of form.rock) if (before(...one.at) && !bare(one)) lay(ctx, one.item.image, ox + one.x * U, oy + one.y * U, one.wide * U, one.tall * U, one.flip);
    ctx.globalCompositeOperation = 'destination-out'; // the rock begins under the lawn
    fill(form.loops, 0.5);
    ctx.globalCompositeOperation = 'source-over';
    fill(lawn, 1);
    for (const one of form.clumps) if (before(one.x, one.y / 2)) put(ctx, one.item, ox + one.x * U, oy + (one.y / 2) * U, U * one.scale, { lean: one.lean });
    // Where the grass fades into its own lawn it hides nothing.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 2; i += 1) ctx.drawImage(ctx.canvas, 0, 0);
  }

  // The meadow with the grass round it as a plain shape: what lies under it can be cut away with this. Only the clumps between left and right.
  function cover(ctx, form, { U, ox, oy, left = -Infinity, right = Infinity }) {
    ctx.beginPath();
    for (const points of form.lawn) { points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](ox + x * U, oy + (y / 2) * U)); ctx.closePath(); }
    ctx.fill();
    for (const one of form.clumps) if (one.x > left - 0.3 && one.x < right + 0.3) put(ctx, one.item, ox + one.x * U, oy + (one.y / 2) * U, U * one.scale, { lean: one.lean });
  }

  // How much of that water one would see, 0 to 1: looked at in fifteen points below the lip.
  function inSight(form, fall) {
    const before = beforeFall(fall);
    const [rock, clumps] = [form.rock.filter((one) => before(...one.at)), form.clumps.filter((one) => before(one.x, one.y / 2))];
    let free = 0;
    for (const share of [-0.8, -0.4, 0, 0.4, 0.8]) {
      const x = fall.x + share * fall.half;
      for (const down of [0.12, 0.3, 0.5]) {
        const y = fall.y + fall.slope * (x - fall.x) + down;
        if (!rock.some((one) => x > one.x && x < one.x + one.wide && y > one.y && y < under(x, [one])) && !clumps.some((one) => covers(one, x, 2 * y))) free += 1;
      }
    }
    return free / 15;
  }

  // The ways people have worn between finished places: strands of points on the ground, evenly spaced. places: { x, y, way: where the way
  // reaches what stands there, from the middle of the place }. They run along the borders between the places: from every piece to the corner
  // in front of it, and from corner to corner round the places in between.
  const EVEN = 0.05;
  function ways(places) {
    const at = (x, y) => places.find((p) => p.x === x && p.y === y);
    const corner = (x, y) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].filter(([a, b]) => at(a, b)).length; // how many meet in front of (x, y)
    const strand = (key, points) => {
      const out = [];
      let left = 0;
      for (let i = 0; i < points.length - 1; i += 1) {
        const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
        let last = b;
        for (let n = 1; n <= 24; n += 1) {
          const u = n / 24;
          const p = [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
          left -= Math.hypot(p[0] - last[0], (p[1] - last[1]) / 2);
          if (left <= 0) { out.push(p); left = EVEN; }
          last = p;
        }
      }
      return { key, points: out };
    };
    const bend = (x, y, n) => (hash(Math.round(x * 2), Math.round(y * 2), 60 + n) - 0.5) * 0.16;
    const node = (px, py) => [px + bend(px, py, 1), py + bend(px, py, 2)];
    const out = [];
    for (const { x, y, way } of places) {
      const [px, py] = [x - y, x + y];
      if (way) {
        // To the corner in front of it, else to the one beside it where most places meet.
        const goal = [[0, 1, corner(x, y), 0.5], [1, 0, corner(x, y - 1), 0], [-1, 0, corner(x - 1, y), 0]].filter((g) => g[2] > 1).sort((a, b) => b[2] + b[3] - a[2] - a[3])[0];
        if (goal) {
          const end = node(px + goal[0], py + goal[1]);
          const [side, there] = [goal[0], way[0] * goal[0]]; // there: how far the way already lies on that side
          const bend = !side ? [way, [way[0] * 1.35, way[1] * 1.35 + 0.15]] : there > 0.2 ? [way, [(way[0] + side) / 2, way[1] * 0.6 + 0.04]]
            : there > -0.2 ? [[side * 0.32, way[1] * 0.7], [side * 0.66, 0.24]] : [way, [0, 0.62], [side * 0.54, 0.4]];
          out.push(strand(`${x},${y}`, [...bend.map(([a, b]) => [px + a, py + b]), end]));
        }
      }
      // Round this place, from the corner behind it to the one in front.
      if (corner(x - 1, y - 1) > 1 && corner(x, y) > 1) {
        const sides = [[1, at(x, y - 1) && at(x + 1, y)], [-1, at(x - 1, y) && at(x, y + 1)]].filter(([, open]) => open).map(([side]) => side);
        if (sides.length) {
          const side = sides[Math.floor(hash(x, y, 77) * sides.length)];
          out.push(strand(`round ${x},${y}`, [node(px, py - 1), node(px + side * 0.52, py - 0.5), node(px + side * 0.94, py), node(px + side * 0.5, py + 0.52), node(px, py + 1)]));
        }
      }
    }
    return out;
  }

  // What lies on those ways, from the back to the front: patches of bare earth, then stepping stones: { item, x, y: on the ground, scale, flip, share:
  // how far along its strand }. Nothing lies at the very edge of the land.
  function paving(strands, form) {
    const [earth, stones] = [[], []];
    for (const { points } of strands) {
      points.forEach(([x, y], i) => {
        if (form.inside(x, y) < 0.1) return;
        const luck = (n) => hash(Math.round(x * 400), Math.round(y * 400), 80 + n);
        const share = i / points.length;
        if (i % 3 === 0) earth.push({ item: kit.earth[Math.floor(luck(0) * kit.earth.length)], x: x + 0.05 * (luck(1) - 0.5), y: y + 0.08 * (luck(2) - 0.5), scale: 0.44 + 0.2 * luck(3), flip: luck(4) > 0.5, share });
        if (i % 4 === 2) stones.push({ item: kit.stone[Math.floor(luck(5) * kit.stone.length)], x: x + 0.1 * (luck(6) - 0.5), y: y + 0.16 * (luck(7) - 0.5), scale: 0.6 + 0.3 * luck(8), flip: luck(9) > 0.5, share });
      });
    }
    const order = (a, b) => a.y - b.y;
    return { earth: earth.sort(order), stones: stones.sort(order) };
  }

  // Wild flowers along the shore and between the places: { x, y } on the ground, item, flip, scale. They stand in patches of one or two kinds,
  // high at the back, low in front, where they would hide the places, and never on a way. A spot belongs to the ground: the same thing
  // always grows there, and it comes up as the land reaches it. rest: the land lies still, so nothing is on its way up. clear: points on the ground
  // where someone stands, whom they do not hide.
  function wild(form, cells, strands = [], { seed = 11, spread = 0.22, rest = true, clear = [] } = {}) {
    const spots = [];
    const at = cells.map(({ x, y }) => [x - y, x + y]);
    const { left, right, back, front } = form.bounds;
    for (let j = Math.floor((back * 2) / spread); j * spread < front * 2; j += 1) {
      for (let i = Math.floor(left / spread); i * spread < right; i += 1) {
        const luck = (n) => hash(i, j, seed + n);
        const px = (i + 0.15 + 0.7 * luck(0)) * spread;
        const py = (j + 0.15 + 0.7 * luck(1)) * spread;
        const deep = form.inside(px, py);
        if (deep < (rest ? 0.03 : 0.02)) continue;
        let off = 1e9;
        for (let k = 0; k < at.length; k += 1) off = Math.min(off, Math.abs(px - at[k][0]) + Math.abs(py - at[k][1])); // how far from the middle of the nearest place: 1 is its border
        if (off < 0.8 || (off < 0.9 && deep > 0.16)) continue;
        if (clear.some(([x, y]) => Math.abs(px - x) < 0.27 && py > y - 0.24 && py < y + 0.56)) continue;
        // 1 at the back of the land, 0 at its front, half in the corners and further inside.
        const rear = 0.5 + 0.5 * clamp((form.inside(px, py + 0.4) - form.inside(px, py - 0.4)) / 0.4, -1, 1);
        const rim = deep < 0.16; // right at the shore, where they stand against the sky
        if (rim && off < (rear > 0.6 ? 0.8 : 0.87)) continue;
        const thick = noise(px * 1.6 + 7, py * 1.6, seed + 20); // where a patch is
        if (luck(2) > (thick - 0.3) * 2.6 + (rim ? 0.22 : 0)) continue;
        // Asked late, as it takes long: nothing grows on a way.
        if (strands.some(({ points }) => points.some((p) => Math.abs(px - p[0]) < 0.17 && Math.hypot(px - p[0], (py - p[1]) / 1.4) < 0.17))) continue;
        const patch = hash(Math.round(px * 1.1 + 0.5 * noise(py, px, 5)), Math.round(py * 1.1), seed + 30);
        const kinds = kit.flower.filter((one) => (rim && rear > 0.7 ? one.h > 0.31 : rear > 0.4 ? one.h > 0.27 : one.h < 0.31));
        const item = kinds[Math.floor(((patch + (luck(3) < 0.3 ? 0.37 : 0)) % 1) * kinds.length)];
        if (spots.some((one) => Math.hypot(one.x - one.y - px, (one.x + one.y - py) / 2) < 0.17)) continue;
        spots.push({ x: (px + py) / 2, y: (py - px) / 2, item, flip: luck(4) > 0.5, scale: (0.76 + 0.4 * luck(5) + (rim ? 0.16 * rear : 0)) * step(0, 0.045, deep) });
      }
    }
    return spots;
  }

  // Crumbs of land that hang in the air below the rock: { item, x, y: units of U on the screen, scale, flip, beat }. A few, of very different sizes.
  function loose(form) {
    const { left, right, tip } = form.bounds;
    const middle = (left + right) / 2;
    const wide = right - left;
    const taken = [];
    const tree = kit.crumb.reduce((most, one) => (one.h > most.h ? one : most)); // the islet with a young tree always goes along
    return [[-0.27, 0.2, 0.9, 11], [0.05, 0.42, 1.35, 23], [0.33, 0.12, 0.7, 37]].map(([share, down, scale, seed]) => {
      const luck = (n) => hash(Math.round(middle * 2), seed, n);
      const x = middle + (share + 0.08 * (luck(1) - 0.5)) * wide;
      const items = scale > 1 ? [tree] : kit.crumb.filter((one) => one !== tree && !taken.includes(one) && (scale < 0.8 ? one.w < 0.24 : one.w > 0.24));
      const item = items[Math.floor(luck(2) * items.length)];
      taken.push(item);
      return { item, x, y: Math.max(tip - 1.1, ...[-0.3, -0.15, 0, 0.15, 0.3].map((d) => form.under(x + d))) + down, scale, flip: luck(3) > 0.5, beat: luck(4) };
    });
  }

  globalThis.Land = { shape, prepare, draw, front, cover, inSight, put, ways, paving, wild, loose };
})();
