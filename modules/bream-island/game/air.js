// The air around the island: the sky by day and in the evening with its sun and its moon, its far islands and drifting clouds, the
// smoke of the chimneys, and the evening's light. Its pictures are made by ../air/make-air.mjs.
//   Air.prepare({ width, height, top, dpr, images, make })   at the start and after a change of size; top: what the phone keeps for itself there
//   Air.sky(ctx, { t, dusk, drift, small, sun, moon })  first: the whole background. small: 0 to 1, a large island needs the room.
//                                                       sun, moon: { up: 0 to 1, it has come out; aside: it hangs on the other side }
//   Air.moonlight(ctx, the same)                        on the sheet of the lamps: the moon shines too
//   Air.hangs('sun' or 'moon', small, aside)            where that is: { x, y, wide }
//   Air.light(ctx, { width, height, dusk })             over the sky and the island, before the lamps, and past the edges of that screen
//   Air.smoke(ctx, { x, y, z, t, seed, dusk })          after the light; (x, y) is the chimney's mouth
// ctx counts in points everywhere.
'use strict';

globalThis.Air = (() => {
  // Where each hangs, as shares of the screen: at the edges, clear of the widest island. Width in points. The further
  // away, the smaller, the paler and the slower it floats.
  const ISLETS = [
    { name: 'far-1', x: 0.11, y: 0.745, w: 104, alpha: 0.95, period: 2600, beat: 0 }, // a village
    { name: 'far-4', x: 0.775, y: 0.735, w: 78, alpha: 0.89, period: 3100, beat: 4 }, // windmills
    { name: 'far-2', x: 0.975, y: 0.19, w: 34, alpha: 0.82, period: 3700, beat: 2 }, // a tree
    { name: 'far-3', x: 0.04, y: 0.397, w: 24, alpha: 0.75, period: 4400, beat: 1 }, // a lighthouse
  ];
  // x at rest (of the right end) and y as shares of the screen, width in points, speed against the walk.
  const CLOUDS = [[0.1, 0.27, 76, 1], [0.62, 0.34, 96, 0.7], [0.3, 0.55, 120, 1.35], [0.85, 0.76, 88, 0.9]];

  // Both have a face. One goes down while the other comes up. Where they hang and how large they are; then the same over an island that
  // fills the picture: on the left under the steps that wait, on the right beside the three dots. The large moon hangs clear of the buttons at the edge. x: from the side of the screen, y: from the top, in points.
  const SUN = [{ x: 56, y: 104, wide: 104 }, { x: 36, y: 92, wide: 64 }, { x: 95, y: 30, wide: 58 }];
  const MOON = [{ x: 104, y: 112, wide: 88 }, { x: 40, y: 96, wide: 58 }, { x: 93, y: 31, wide: 52 }];
  // The sun on the left, the moon on the right; aside: on the other side.
  function hangs(name, small, aside) {
    const [large, left, right] = name === 'sun' ? SUN : MOON;
    const over = (name === 'sun') === aside;
    const at = (key) => large[key] + ((over ? right : left)[key] - large[key]) * small;
    return { x: over ? width - at('x') : at('x'), y: top + at('y'), wide: at('wide') };
  }

  // The plume's loop: in one PERIOD a puff climbs two places, a big one's and a small one's, and all looks as before.
  const FRAMES = 36;
  const COLUMNS = 9;
  const PERIOD = 2400;
  const BOX = { w: 36, h: 46, x: 11, y: 42 }; // a frame in points at z = 1, and the chimney's mouth in it
  const SMOKE = [{ fill: '#fff0d2', shade: '#b29c9f' }, { fill: '#dcc3cf', shade: '#8a74a0' }]; // day, evening

  let width = 0;
  let height = 0;
  let top = 0;
  let images = null;
  let skies = []; // day and evening, at the screen's size
  let plumes = []; // day and evening, FRAMES pictures each on one sheet
  let step = { w: 0, h: 0 }; // a frame of those sheets in pixels

  function screenful(image, dpr, make) {
    const [c, g] = make(width * dpr, height * dpr);
    const k = Math.max(c.width / image.width, c.height / image.height);
    g.drawImage(image, (c.width - image.width * k) / 2, (c.height - image.height * k) / 2, image.width * k, image.height * k);
    return c;
  }

  // Frame `f` of the plume: puffs [x, y, radius, strength] that leave the mouth thin, climb, widen and fade away.
  function puffsAt(f) {
    const way = (p) => [10 * p * p + 0.9 * Math.sin(p * 7), -1 - 31 * p];
    const round = [];
    // A thin stem that stays at the mouth.
    for (let p = 0; p < 0.24; p += 0.03) round.push([...way(p), 1.5 + 4.4 * p, 0.9 * (1 - p / 0.24)]);
    for (let i = -1; i < 10; i++) {
      const p = (i + (2 * f) / FRAMES) / 10;
      if (p < 0 || p > 1) continue; // no strength at either end, no pop
      const odd = i & 1;
      const r = (1.7 + 6 * p) * (odd ? 1 : 0.82);
      const [x, y] = way(p);
      round.push([x + (odd ? 0.35 : -0.35) * r, y, r, Math.min(1, p / 0.07, (1 - p) / 0.6)]);
    }
    return round;
  }

  // Watercolour: soft round washes with a cooler underside, the paper's grain through them, no line.
  function plume({ fill, shade }, res, make) {
    const [sheet, all] = make(step.w * COLUMNS, step.h * Math.ceil(FRAMES / COLUMNS));
    const [frame, g] = make(step.w, step.h);
    // The grain: where the paper took less colour. Always the same, so it does not shimmer.
    const [paper, p] = make(BOX.w * 2, BOX.h * 2);
    const specks = p.createImageData(paper.width, paper.height);
    for (let i = 3, n = 7; i < specks.data.length; i += 4) {
      n = (n * 16807) % 2147483647;
      specks.data[i] = n % 64;
    }
    p.putImageData(specks, 0, 0);
    const wash = (round, colour, dx, dy, size) => {
      for (const [x, y, r, strength] of round) {
        const [cx, cy, out] = [x + r * dx, y + r * dy, r * size];
        const soft = g.createRadialGradient(cx, cy, 0, cx, cy, out);
        soft.addColorStop(0, colour);
        soft.addColorStop(0.62, `${colour}d8`);
        soft.addColorStop(1, `${colour}00`);
        g.globalAlpha = strength;
        g.fillStyle = soft;
        g.fillRect(cx - out, cy - out, 2 * out, 2 * out);
      }
      g.globalAlpha = 1;
    };
    all.globalAlpha = 0.75; // wood smoke on a calm day: the sky shows through even its thickest
    for (let f = 0; f < FRAMES; f++) {
      const round = puffsAt(f);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, step.w, step.h);
      g.setTransform(res, 0, 0, res, BOX.x * res, BOX.y * res);
      wash(round, shade, 0.1, 0.16, 1.25);
      wash(round, fill, -0.12, -0.16, 1.15); // the light comes from the upper left
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(paper, 0, 0, step.w, step.h);
      all.drawImage(frame, (f % COLUMNS) * step.w, Math.floor(f / COLUMNS) * step.h);
    }
    frame.width = frame.height = paper.width = paper.height = 0;
    return sheet;
  }

  function prepare({ width: w, height: h, top: above, dpr, images: loaded, make }) {
    // Safari frees canvas memory late: the old sheets are emptied at once.
    for (const c of [...skies, ...plumes]) c.width = c.height = 0;
    [width, height, top, images] = [w, h, above, loaded];
    skies = [screenful(images.sky, dpr, make), screenful(images['sky-dusk'], dpr, make)];
    const res = dpr * 1.35; // the camera goes a little past 1
    step = { w: Math.ceil(BOX.w * res), h: Math.ceil(BOX.h * res) };
    plumes = SMOKE.map((colours) => plume(colours, res, make));
  }

  // The day picture, the evening one faded in over it. `alpha`: how solid the two are together, at any hour.
  function fade(ctx, day, evening, dusk, alpha, ...where) {
    if (dusk < 1) {
      ctx.globalAlpha = (alpha * (1 - dusk)) / (1 - alpha * dusk);
      ctx.drawImage(day, ...where);
    }
    if (dusk > 0) {
      ctx.globalAlpha = alpha * dusk;
      ctx.drawImage(evening, ...where);
    }
    ctx.globalAlpha = 1;
  }

  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const turned = (ctx, image, angle, wide) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.drawImage(image, -wide / 2, -wide / 2, wide, wide);
    ctx.restore();
  };

  function sun(ctx, { t, dusk, small, sun: { up, aside } }) {
    const there = 1 - smooth(0.05, 0.7, dusk);
    if (up <= 0 || there <= 0) return;
    const { x, y, wide } = hangs('sun', small, aside);
    ctx.save();
    ctx.globalAlpha = Math.min(1, there * 1.7, up * 3);
    ctx.translate(x, y + 110 * (1 - there) - 60 * (1 - back(up)));
    turned(ctx, images['sun-rays'], t / 9000, wide * (1 + 0.02 * Math.sin(t / 700)));
    turned(ctx, images['sun-face'], 0.07 * Math.sin(t / 1700), (wide * 608) / 1064);
    ctx.restore();
  }

  function moon(ctx, { t, dusk, small, moon: { up, aside } }, strength = 1) {
    const there = smooth(0.35, 1, dusk);
    if (up <= 0 || there <= 0) return;
    const { x, y, wide } = hangs('moon', small, aside);
    ctx.save();
    ctx.globalAlpha = Math.min(1, there * 1.4, up * 3) * strength;
    ctx.translate(x, y + 80 * (1 - there) - 60 * (1 - back(up)) + 2.5 * Math.sin(t / 1900));
    if (strength < 1) { // its own light on the sky
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, wide * 1.05);
      for (const [at, alpha] of [[0, 0.34], [0.45, 0.2], [1, 0]]) halo.addColorStop(at, `rgba(255,226,170,${alpha})`);
      ctx.fillStyle = halo;
      ctx.fillRect(-wide * 1.1, -wide * 1.1, wide * 2.2, wide * 2.2);
    }
    turned(ctx, images.moon, 0.05 * Math.sin(t / 2300), wide);
    ctx.restore();
  }
  const moonlight = (ctx, view) => moon(ctx, view, 0.72);

  // drift: how far the clouds have gone by.
  function sky(ctx, view) {
    const { t, dusk, drift } = view;
    fade(ctx, skies[0], skies[1], dusk, 1, 0, 0, width, height);
    sun(ctx, view);
    moon(ctx, view);
    for (const { name, x, y, w, alpha, period, beat } of ISLETS) {
      const image = images[name];
      const h = (w * image.height) / image.width;
      fade(ctx, image, images[`${name}-dusk`], dusk, alpha, x * width - w / 2, y * height - h / 2 + 3 * Math.sin(t / period + beat), w, h);
    }
    CLOUDS.forEach(([x, y, w, speed], i) => {
      const name = `cloud-${1 + (i % 3)}`;
      const image = images[name];
      const span = width + w + 40;
      fade(ctx, image, images[`${name}-dusk`], dusk, 1, ((x * width + drift * speed * 1.6) % span) - w, y * height, w, (w * image.height) / image.width);
    });
  }

  function smoke(ctx, { x, y, z, t, seed, dusk }) {
    const f = Math.floor((((t / PERIOD + seed * 0.37) % 1) + 1) % 1 * FRAMES);
    fade(ctx, plumes[0], plumes[1], dusk, 1, (f % COLUMNS) * step.w, Math.floor(f / COLUMNS) * step.h, step.w, step.h,
      x - BOX.x * z, y - BOX.y * z, BOX.w * z, BOX.h * z);
  }

  function gradient(ctx, from, to, stops) {
    const g = ctx.createLinearGradient(...from, ...to);
    for (const [at, colour] of stops) g.addColorStop(at, colour);
    return g;
  }

  // Low sun from the left: it takes blue out and leaves grass green and roofs orange; only the far side turns cool.
  function light(ctx, { width: w, height: h, dusk }) {
    if (dusk <= 0) return;
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = dusk;
    ctx.fillStyle = gradient(ctx, [0, h * 0.3], [w, h * 0.66], [[0, 'rgb(202,180,180)'], [0.45, 'rgb(164,156,181)'], [1, 'rgb(113,113,175)']]);
    ctx.fillRect(-w, -h, 3 * w, 3 * h);
    // The clouds the boots stand on are below the island: they turn rose.
    ctx.fillStyle = gradient(ctx, [0, h * 0.76], [0, h * 0.9], [[0, 'rgb(255,255,255)'], [1, 'rgb(218,172,190)']]);
    ctx.fillRect(0, h * 0.76, w, h * 0.24);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  return { prepare, sky, moonlight, hangs, smoke, light };
})();
