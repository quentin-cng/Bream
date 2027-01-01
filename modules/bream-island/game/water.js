// Running water: a brook from the pond's rim to the edge of the land, the drawn fall from there into the sky, glints on the pond.
// Places and sizes are points of the screen, t is milliseconds, z the camera's zoom. Everything painted is kept as a picture;
// a frame only slides the brook's light streaks, shows the next picture of the loop and lets the mist breathe.
//
//   Water.prepare({ make, dpr, pond, fall })          once; pond: the painted pond (assets/pond.webp), its stones line the brook:
//                                                     [image, x, y, w, h], where it lies in its square, in shares of that;
//                                                     fall: { image, width, height } assets/fall.webp, the size of one of its eight frames
//   Water.brook(g, { points, w, t, z, lip })          points: [x, y] pairs, the first one in the pond's water, the last one where it
//                                                     falls; lip: { w, slope } the fall there, the brook opens out to meet it
//   Water.fall(g, { x, y, w, t, z, slope, mirror })   x, y: middle of the lip, w: its width, slope: how the edge runs there, -0.5 lower
//                                                     right, 0.5 lower left
//   Water.sparkle(g, { x, y, w, t, z })               x, y: middle of the pond, w: its width
(() => {
  'use strict';

  // The painted pond's water (art/pond.png), and the clearer blue it turns into on its way to the edge.
  const HERE = { pond: '#7e9ea3', water: '#8fb7c9', deep: '#6890a8', foam: '#eef4ea', end: '#a6c9d6', pale: '186,218,224', blue: '104,144,168', light: '198,226,230', damp: 'rgba(104,120,40,0.3)', fall: null };
  let look = HERE; // on other islands the water has other colours; fall: what the drawn fall is washed with
  // The drawn loop (water/make-water.mjs): where its lip is in a frame, in its pixels, how wide, and how long a frame stays.
  const LIP = { x: 98, y: 34, w: 150 }; // the crest rises a little over the brook
  const STEP = 110;
  const BEND = 230; // rows of a frame that follow a slanting edge; below them the water falls straight

  // Traced round stones and grass of art/cut-pond.png, in its 1254 pixels.
  const STONES = [
    [653, 605, 655, 595, 660, 586, 670, 580, 683, 576, 696, 578, 707, 584, 715, 592, 718, 601, 716, 606, 710, 611, 702, 613, 687, 613, 673, 613, 659, 609],
    [737, 616, 739, 610, 745, 604, 755, 599, 766, 598, 779, 600, 787, 605, 793, 611, 795, 617, 790, 623, 782, 629, 773, 631, 759, 630, 748, 627, 740, 622],
    [369, 729, 370, 723, 373, 717, 379, 712, 387, 710, 396, 711, 403, 714, 409, 721, 411, 729, 407, 731, 399, 732, 387, 732, 376, 731],
    [394, 748, 396, 741, 402, 735, 410, 731, 422, 730, 432, 733, 439, 739, 443, 745, 445, 751, 444, 757, 437, 759, 425, 762, 413, 760, 402, 759, 396, 755],
    [815, 746, 817, 739, 823, 730, 831, 726, 841, 725, 850, 728, 856, 733, 858, 739, 857, 745, 851, 748, 841, 750, 829, 751, 820, 749],
  ];
  const TUFTS = [
    [355, 661, 365, 657, 362, 650, 373, 652, 372, 637, 375, 637, 382, 644, 387, 651, 389, 637, 392, 632, 396, 633, 398, 644, 403, 639, 410, 636, 410, 643, 419, 650, 426, 652, 420, 659, 429, 661, 419, 667, 409, 667, 398, 670, 385, 672, 371, 669, 364, 665],
    [745, 773, 754, 769, 750, 760, 753, 759, 758, 763, 761, 749, 763, 746, 767, 750, 771, 759, 774, 760, 779, 751, 781, 750, 782, 759, 785, 763, 790, 763, 787, 770, 802, 775, 789, 777, 776, 781, 762, 784, 753, 780],
  ];

  let make = null;
  let dpr = 1;
  let stones = [];
  let tufts = [];
  let grain = null;
  let mist = null;
  let drawn = null; // the loop: { image, width, height }
  const brooks = new Map();
  const falls = new Map();

  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function trace(g, points, close = true) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
  }

  // Cuts one thing out of the painted pond.
  function lift([image, left, top, wide], flat) {
    const side = image.width / wide; // of the whole square
    const k = side / 1254;
    const points = [];
    for (let i = 0; i < flat.length; i += 2) points.push([flat[i] * k, flat[i + 1] * k]);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [x, y] = [Math.floor(Math.min(...xs)) - 1, Math.floor(Math.min(...ys)) - 1];
    const [c, g] = make(Math.max(...xs) - x + 2, Math.max(...ys) - y + 2);
    g.translate(-x, -y);
    trace(g, points);
    g.save();
    g.clip();
    g.drawImage(image, Math.round(left * side), Math.round(top * side));
    g.restore();
    g.strokeStyle = 'rgba(58,37,23,0.55)';
    g.lineWidth = 1.6 * k;
    g.lineJoin = 'round';
    g.stroke();
    return c;
  }

  // Paper grain, laid over whatever is already on the picture.
  function paper(g, c) {
    g.save();
    g.setTransform(dpr / 2, 0, 0, dpr / 2, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = g.createPattern(grain, 'repeat');
    g.fillRect(0, 0, (c.width * 2) / dpr, (c.height * 2) / dpr);
    g.restore();
  }

  function makeGrain() {
    const [c, g] = make(128, 128);
    const data = g.createImageData(128, 128);
    const rnd = random(3);
    for (let i = 0; i < data.data.length; i += 4) {
      const v = rnd() - 0.5;
      data.data.set(v > 0 ? [255, 248, 225] : [58, 45, 40], i);
      data.data[i + 3] = v * v * 230;
    }
    g.putImageData(data, 0, 0);
    return c;
  }

  // A soft breath of spray, without an outline.
  function makeMist() {
    const [c, g] = make(96, 64);
    for (const [x, y, r] of [[34, 36, 26], [58, 28, 27], [62, 40, 22], [46, 40, 24]]) {
      const soft = g.createRadialGradient(x, y, 0, x, y, r);
      soft.addColorStop(0, 'rgba(246,249,245,0.95)');
      soft.addColorStop(0.55, 'rgba(232,242,244,0.6)');
      soft.addColorStop(1, 'rgba(232,242,244,0)');
      g.fillStyle = soft;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return c;
  }

  // ---------------------------------------------------------------- the brook

  // A smooth line through the points, a step about every 1.5 points.
  function course(points) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
      for (let j = 0; j < n; j++) {
        const u = j / n;
        out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)));
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  // Points of the line with their way to the bank. Sums are done on the ground (y twice as long), so the brook lies flat.
  function banks(points, w) {
    const line = course(points);
    let s = 0;
    const list = line.map(([x, y], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const [dx, dy] = [b[0] - a[0], 2 * (b[1] - a[1])];
      const long = Math.hypot(dx, dy) || 1;
      if (i) s += Math.hypot(x - line[i - 1][0], y - line[i - 1][1]);
      return { x, y, s, nx: -dy / long, ny: dx / long / 2 };
    });
    // +1 is the bank nearer to the eye, the same one all the way down.
    const turn = list.reduce((sum, p) => sum + p.nx + 4 * p.ny, 0) < 0 ? -1 : 1;
    for (const p of list) {
      p.nx *= turn;
      p.ny *= turn;
      p.half = (w / 2) * (1 + 0.11 * Math.sin(p.s * 0.23 + 1) + 0.07 * Math.sin(p.s * 0.57) + 0.4 * Math.max(0, 1 - p.s / 11) ** 2);
    }
    return list;
  }

  // The last stretch opens out until its two banks meet the fall's top edge, a little inside it so that the fall covers them.
  function flare(list, lip) {
    const end = list[list.length - 1];
    let [hx, hy] = [lip.w * 0.39, lip.w * 0.39 * lip.slope];
    if (hx * end.nx + 4 * hy * end.ny < 0) [hx, hy] = [-hx, -hy];
    for (const p of list) {
      const k = clamp(1 - (end.s - p.s) / 22, 0, 1) ** 2.4; // like a trumpet, so the banks curve
      const x = p.nx * p.half * (1 - k) + hx * k;
      const y = p.ny * p.half * (1 - k) + hy * k;
      p.half = Math.hypot(x, 2 * y) || 1;
      [p.nx, p.ny] = [x / p.half, y / p.half];
    }
  }

  const beside = (p, o, extra = 0) => [p.x + p.nx * (o * p.half + Math.sign(o) * extra), p.y + p.ny * (o * p.half + Math.sign(o) * extra)];
  const along = (list, o, extra) => list.map((p) => beside(p, o, extra));
  const ribbon = (g, list, extra = 0) => trace(g, [...along(list, 1, extra), ...along(list, -1, extra).reverse()]);

  function paintBrook(points, w, res, lip) {
    const list = banks(points, w);
    flare(list, lip);
    const length = list[list.length - 1].s;
    const all = [...along(list, 1, 10), ...along(list, -1, 10)];
    const x = Math.min(...all.map((p) => p[0])) - 6;
    const y = Math.min(...all.map((p) => p[1])) - 10;
    const size = [(Math.max(...all.map((p) => p[0])) + 6 - x) * res, (Math.max(...all.map((p) => p[1])) + 8 - y) * res];
    const sheet = () => {
      const [c, g] = make(...size);
      g.setTransform(res, 0, 0, res, -x * res, -y * res);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      return [c, g];
    };
    const rnd = random(19);
    const [water, g] = sheet();

    // A little damp grass along both banks, only once the brook has left the pond.
    const out = list.filter((p) => p.s > w * 0.55);
    ribbon(g, out, 1.8);
    g.fillStyle = look.damp;
    g.fill();

    ribbon(g, list);
    const [first, final] = [list[0], list[list.length - 1]];
    const run = g.createLinearGradient(first.x, first.y, final.x, final.y);
    run.addColorStop(0.22, look.pond);
    run.addColorStop(0.6, look.water);
    run.addColorStop(1, look.end);
    g.fillStyle = run;
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < length / 2.2; i++) {
      const p = list[Math.floor(rnd() * list.length)];
      const [bx, by] = beside(p, rnd() * 1.6 - 0.8);
      g.fillStyle = rnd() < 0.5 ? `rgba(${look.pale},0.4)` : `rgba(${look.blue},0.28)`;
      g.beginPath();
      g.ellipse(bx, by, 2 + rnd() * 4.5, 1 + rnd() * 1.8, (rnd() - 0.5) * 0.5, 0, 7);
      g.fill();
    }
    // Light in the middle, deeper under the far bank, shallow and pale along the near one; each in two soft strokes.
    g.lineJoin = 'round';
    for (const [o, colour, wide] of [[0.1, `rgba(${look.light},0.3)`, w * 0.55], [0.15, `rgba(${look.light},0.35)`, w * 0.25], [-1, `rgba(${look.blue},0.45)`, 7], [-1, look.deep, 3.4], [1, 'rgba(216,232,224,0.55)', 2.8]]) {
      trace(g, along(o < 0 ? out : list, o), false); // the deep water stops short of the pond
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.stroke();
    }
    g.restore();

    // The banks: a thin brown line that comes and goes.
    for (const [o, wide, dash] of [[-1, 0.75, [9, 5, 4, 11, 14, 7, 2, 8]], [1, 0.6, [5, 12, 8, 6, 3, 15, 11, 9]]]) {
      trace(g, along(out, o), false);
      g.strokeStyle = 'rgba(104,66,36,0.75)';
      g.lineWidth = wide;
      g.setLineDash(dash);
      g.stroke();
    }
    g.setLineDash([]);
    paper(g, water);

    // The mouth melts into the pond.
    const mouth = g.createRadialGradient(list[0].x, list[0].y, w * 0.12, list[0].x, list[0].y, w * 0.5);
    mouth.addColorStop(0, '#000');
    mouth.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = mouth;
    g.fillRect(list[0].x - w, list[0].y - w, w * 2, w * 2);

    // Stones and grass along the banks: two frame the mouth, two the lip, the others take turns in between.
    const count = clamp(Math.round(length / 14) + 3, 5, 9);
    const things = [[0.19, 1, stones[3], 11], [0.24, -1, stones[2], 8], [0.82, 1, stones[1], 11], [0.89, -1, stones[0], 10]];
    for (let i = 0; i < count - 4; i++) {
      const share = 0.33 + (0.46 * (i + 0.5)) / (count - 4);
      things.push([share, i % 2 ? -1 : 1, stones[(i + 4) % stones.length], 6.5 + rnd() * 2.5]);
    }
    for (const [share, o, i, wide, flip] of [[0.29, 1, 0, 13], [0.74, -1, 1, 12], [0.66, 1, 1, 10.5, true], [0.42, -1, 0, 10, true]]) {
      things.push([share, o, tufts[i], wide, flip]);
    }
    // Grass closes over the edge here and there, and where the brook opens out at its end.
    for (let share = 0.2; share < 0.85; share += 0.11 + rnd() * 0.08) things.push([share, rnd() < 0.5 ? -1 : 1, tufts[Math.floor(rnd() * 2)], 6 + rnd() * 3.5, rnd() < 0.5, 0.85]);
    things.push([0.9, 1, tufts[0], 11, false, 0.95], [0.97, 1, tufts[1], 8, true, 0.95]);
    const placed = things.map(([share, o, image, wide, flip, over]) => {
      const p = list.find((q) => q.s >= share * length) || list[list.length - 1];
      const [tx, ty] = over ? beside(p, o * over) : beside(p, o * 1.1, 1.4);
      return { x: tx, y: ty, image, wide, flip, high: (wide * image.height) / image.width };
    });
    const [decor, d] = sheet();
    for (const thing of placed.sort((a, b) => a.y - b.y)) {
      d.fillStyle = 'rgba(52,44,12,0.28)';
      d.beginPath();
      d.ellipse(thing.x + 1.2, thing.y + thing.high * 0.25, thing.wide * 0.52, thing.high * 0.2, 0, 0, 7);
      d.fill();
      d.save();
      d.translate(thing.x, thing.y);
      d.scale(thing.flip ? -1 : 1, 1);
      d.drawImage(thing.image, -thing.wide / 2, -thing.high * 0.68, thing.wide, thing.high);
      d.restore();
    }

    const lanes = [[-0.4, [5, 13, 3, 19]], [0.08, [9, 21, 2, 8]], [0.5, [3, 11, 6, 17]]].map(([o, dash], i) => {
      const lane = new Path2D();
      list.forEach((p, n) => {
        const [lx, ly] = beside(p, o + 0.09 * Math.sin(p.s * 0.3 + i * 2));
        if (n) lane.lineTo(lx, ly); else lane.moveTo(lx, ly);
      });
      return { lane, dash, round: dash.reduce((a, b) => a + b), ahead: i * 17 };
    });
    return { water, decor, lanes, res, x, y, start: list[0], end: list[list.length - 1] };
  }

  function brook(g, { points, w, t, z = 1, lip }) {
    const [x0, y0] = points[0];
    const local = points.map(([x, y]) => [(x - x0) / z, (y - y0) / z]);
    const mouth = { w: lip.w / z, slope: lip.slope };
    const key = `${local.flat().map((v) => v.toFixed(1))} ${(w / z).toFixed(1)} ${mouth.w.toFixed(1)} ${mouth.slope.toFixed(2)}`;
    let art = brooks.get(key);
    if (!art || dpr * z > art.res * 1.15 || dpr * z < art.res * 0.6) {
      if (art) wipe(art);
      tidy(brooks, 6, t);
      art = paintBrook(local, w / z, dpr * z, mouth);
      brooks.set(key, art);
    }
    art.seen = t;
    const { water, decor, lanes, res, x, y, start, end } = art;
    g.save();
    g.translate(x0, y0);
    g.scale(z, z);
    g.drawImage(water, x, y, water.width / res, water.height / res);
    const shine = g.createLinearGradient(start.x, start.y, end.x, end.y);
    shine.addColorStop(0, 'rgba(238,244,234,0)');
    shine.addColorStop(0.3, 'rgba(238,244,234,0.85)');
    shine.addColorStop(0.7, 'rgba(238,244,234,0.85)');
    shine.addColorStop(1, 'rgba(238,244,234,0)');
    g.strokeStyle = shine;
    g.lineWidth = 0.8;
    g.lineCap = 'round';
    for (const { lane, dash, round, ahead } of lanes) {
      g.setLineDash(dash);
      g.lineDashOffset = -((t * 0.017 + ahead) % round);
      g.stroke(lane);
    }
    g.setLineDash([]);
    g.drawImage(decor, x, y, decor.width / res, decor.height / res);
    g.restore();
  }

  // ---------------------------------------------------------------- the fall

  // The loop with its upper part bent to the edge it falls from, and mirrored for the other side of the island: a strip like
  // the drawn one, made column by column.
  function paintFall(slope, mirror) {
    const { image, width: w, height: h } = drawn;
    const rise = Math.ceil(Math.abs(slope) * w); // room above for the end of the lip that climbs
    const [c, g] = make(w * 8, h + rise);
    const middle = mirror ? w - LIP.x : LIP.x;
    for (let left = 0; left < w * 8; left += w) {
      for (let i = 0; i < w; i++) {
        const column = mirror ? w - 1 - i : i;
        const down = slope * (column + 0.5 - middle);
        g.drawImage(image, left + i, 0, 1, BEND, left + column, rise + down, 1, BEND - down);
        g.drawImage(image, left + i, BEND, 1, h - BEND, left + column, rise + BEND, 1, h - BEND);
      }
    }
    if (look.soft) { // it ends over the rock: there it thins out instead of stopping
      const thin = g.createLinearGradient(0, rise + h * 0.42, 0, rise + h * 0.9);
      for (const [at, left] of [[0, 1], [0.4, 0.66], [0.75, 0.2], [1, 0]]) thin.addColorStop(at, `rgba(0,0,0,${left})`);
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = thin;
      g.fillRect(0, 0, c.width, c.height);
    }
    return { c, rise, middle };
  }

  // Puffs where it comes apart: across (in widths of the lip), pixels of a frame under the lip, size, turn in the round.
  const MIST = [[-0.26, 505, 1.15, 0], [0.28, 535, 1, 0.36], [0.02, 570, 1.35, 0.69]];

  function fall(g, { x, y, w, t, z = 1, slope = -0.5, mirror = false }) {
    const key = `${slope.toFixed(2)} ${mirror}`;
    let art = falls.get(key);
    if (!art) {
      tidy(falls, 4, t);
      art = paintFall(slope, mirror);
      falls.set(key, art);
    }
    art.seen = t;
    const { c, rise, middle } = art;
    const k = w / LIP.w; // points in a pixel of the painting
    const frame = Math.floor(t / STEP) % 8;
    g.drawImage(c, frame * drawn.width, 0, drawn.width, c.height, x - middle * k, y - (rise + LIP.y) * k, drawn.width * k, c.height * k);

    g.save();
    const solid = g.globalAlpha;
    for (const [across, down, size, turn] of MIST) {
      const life = (t / 4200 + turn) % 1;
      const swell = Math.sin(life * Math.PI);
      const wide = w * size * (0.75 + 0.55 * life);
      g.globalAlpha = solid * (look.soft ? 0.66 : 0.42) * swell;
      g.drawImage(mist, x + across * w - wide / 2, y + (look.soft ? down - 120 : down) * k - wide / 3 - 3 * z * life, wide, (wide * 2) / 3);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- on the pond

  function sparkle(g, { x, y, w, t, z = 1 }) {
    g.save();
    const k = (t / 4600) % 1;
    g.strokeStyle = look.foam;
    g.lineWidth = 0.7 * z;
    g.globalAlpha = 0.65 * Math.min(1, k * 6) * (1 - k);
    g.beginPath();
    g.ellipse(x + w * 0.13, y + w * 0.035, w * (0.03 + 0.13 * k), w * (0.015 + 0.065 * k), 0, 0, 7);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#fffdf2';
    for (const [across, down, turn] of [[-0.2, -0.05, 0], [0.24, -0.02, 0.37], [-0.02, 0.12, 0.71]]) {
      const life = ((t / 2900 + turn) % 1) / 0.28;
      if (life > 1) continue;
      const r = 3.3 * z * Math.sin(life * Math.PI);
      const [cx, cy] = [x + across * w, y + down * w];
      g.beginPath();
      g.moveTo(cx - r, cy);
      for (const [px, py] of [[0, -r * 0.75], [r, 0], [0, r * 0.75], [-r, 0]]) g.quadraticCurveTo(cx, cy, cx + px, cy + py);
      g.fill();
    }
    g.restore();
  }

  // Safari frees canvas memory late: pictures that are done with are emptied at once.
  function wipe({ water, decor, c }) {
    for (const old of [water, decor, c]) if (old) old.width = old.height = 0;
  }

  function empty(cache) {
    for (const art of cache.values()) wipe(art);
    cache.clear();
  }

  // Room for one more. While there are `most` or more, those go that have not been on the screen for a second. What is on it stays, however
  // many ponds there are: else each picture of the island would paint all of them anew.
  function tidy(cache, most, t) {
    for (const [key, art] of cache) {
      if (cache.size < most) return;
      if (Math.abs(t - art.seen) > 1000) {
        wipe(art);
        cache.delete(key);
      }
    }
  }

  function prepare(given) {
    ({ make, dpr } = given);
    look = { ...HERE, ...given.look, soft: Boolean(given.look) };
    // Five stones and two tufts, as from the pond: of those an island has the lowest stones, which lie well along a bank.
    const flat = [...(given.stones ?? [])].sort((a, b) => a.height / a.width - b.height / b.width);
    stones = flat.length > 4 ? flat.slice(0, 5) : STONES.map((shape) => lift(given.pond, shape));
    tufts = given.tufts?.length > 1 ? given.tufts : TUFTS.map((shape) => lift(given.pond, shape));
    grain = makeGrain();
    mist = makeMist();
    // For every edge it is cut into thousands of strips: from a canvas in a twentieth of the time that takes from a picture.
    if (drawn) drawn.image.width = drawn.image.height = 0;
    const { image } = given.fall;
    const [copy, g] = make(image.width, image.height);
    g.drawImage(image, 0, 0);
    if (look.fall) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = look.fall; g.fillRect(0, 0, copy.width, copy.height); }
    drawn = { ...given.fall, image: copy };
    empty(brooks);
    empty(falls);
  }

  globalThis.Water = { prepare, brook, fall, sparkle };
})();
