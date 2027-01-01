// What drifts through the air of an island: petals, snow, gulls, embers. Small paintings of its own (assets/<island>/), each on a way that follows from
// the time alone, so nothing of it is kept. The first island has none: its air is as it always was.
//
//   Weather.draw(ctx, { isle, images, t, dusk, width, height, floor, whole })   before the evening falls; floor: where the cards begin
//   Weather.shine(ctx, the same)                                               after it: what glows by itself
(() => {
  'use strict';

  const TURN = Math.PI * 2;
  const luck = (n, s) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  // It comes and goes softly at both ends of its way.
  const soft = (k, edge = 0.12) => clamp(Math.min(k, 1 - k) / edge);

  function put(g, image, x, y, size, turn = 0, tall = 1, alpha = 1, flip = false) {
    if (!image || alpha <= 0) return;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.rotate(turn);
    g.scale(flip ? -1 : 1, tall);
    g.drawImage(image, -size, -size, size * 2, size * 2); // the painting fills about half of its field
    g.restore();
  }

  // Falling, each with its own swing. wind: how far it is carried while it falls, in widths.
  function fall(g, { images, t, width, height, floor }, names, { many, size, secs, wind, tumble = 1, alpha = 0.95 }) {
    for (let n = 0; n < many; n += 1) {
      const long = secs * (0.8 + 0.6 * luck(n, 1)) * 1000;
      const age = t / long + luck(n, 2);
      const [k, round] = [age % 1, Math.floor(age)];
      const near = 0.62 + 0.55 * luck(n, 3);
      const swing = t / 1000 + n * 1.7;
      const x = (luck(n + round * 7.3, 4) * 1.5 - (wind > 0 ? 0.45 : 0.05) + wind * k) * width + Math.sin(swing * 0.9) * 14 * near;
      const y = -20 + k * (floor + 30);
      put(g, images[names[Math.floor(luck(n, 5) * names.length)]], x, y, size * near, tumble * (swing * (luck(n, 6) < 0.5 ? 0.9 : -0.7) + n), tumble ? 0.55 + 0.45 * Math.abs(Math.cos(swing * 1.3)) : 1, alpha * soft(k, 0.1));
    }
  }

  // The ball of dry twigs comes by now and then, in hops, along the front of the island.
  function weed(g, { images, t, width, floor }) {
    const round = Math.floor(t / 19000);
    const k = (t % 19000) / 8200;
    if (k > 1) return;
    const x = -40 + (width + 80) * k;
    const hop = Math.abs(Math.sin(k * TURN * 2.6));
    const y = floor - 52 - 36 * luck(round, 9) - hop * 34;
    put(g, images.weed, x, y, 17, k * 21, 1, 1);
  }

  // Gulls cross the sky, one a little behind the other.
  function gulls(g, { images, t, width, floor }) {
    for (let n = 0; n < 3; n += 1) {
      const long = 26000 + n * 5200;
      const age = t / long + 0.35 * n + 0.1;
      const [k, round] = [age % 1, Math.floor(age)];
      const left = luck(round, n + 11) < 0.5;
      const x = (left ? 1 - k : k) * (width + 120) - 60;
      const beat = (t / 1000 + n * 0.7) % 3.4; // it flaps for a while and then glides
      const wing = beat < 1.5 && Math.floor(beat / 0.19) % 2;
      const y = floor * (0.16 + 0.17 * luck(round, n + 21)) + Math.sin(t / 900 + n) * 5;
      put(g, images[wing ? 'gull-2' : 'gull-1'], x, y, 15 - n * 2.6, Math.sin(t / 1300 + n) * 0.07, 1, 0.96, left);
    }
  }

  function rise(g, { images, t, width, floor }, name, { many, size, secs, glow = 1 }) {
    for (let n = 0; n < many; n += 1) {
      const long = secs * (0.7 + 0.8 * luck(n, 1)) * 1000;
      const age = t / long + luck(n, 2);
      const [k, round] = [age % 1, Math.floor(age)];
      const x = (0.06 + 0.88 * luck(n + round * 3.1, 4)) * width + Math.sin(t / 1100 + n * 2) * 13 + k * 22;
      const y = floor - 8 - k * floor * (0.55 + 0.35 * luck(n, 7));
      put(g, images[name], x, y, size * (0.65 + 0.6 * luck(n, 3)) * (1 - 0.35 * k), Math.sin(t / 800 + n) * 0.5, 1, soft(k, 0.2) * glow * (0.75 + 0.25 * Math.sin(t / 130 + n * 5)));
    }
  }

  // Moths go round the lights, never straight.
  function moths(g, { images, t, width, floor }) {
    for (let n = 0; n < 5; n += 1) {
      const s = t / 1000 + n * 20;
      const x = width * (0.5 + 0.4 * Math.sin(s * (0.11 + 0.02 * n) + n) + 0.07 * Math.sin(s * 0.9 + n * 2));
      const y = floor * (0.5 + 0.27 * Math.cos(s * (0.13 + 0.015 * n) + n * 2) + 0.035 * Math.sin(s * 1.7));
      const flap = 0.5 + 0.5 * Math.sin(s * 15);
      g.save();
      g.translate(x, y);
      g.rotate(0.5 * Math.sin(s * 0.7));
      g.scale(0.5 + 0.5 * flap, 1);
      if (images.moth) g.drawImage(images.moth, -7, -7, 14, 14);
      g.restore();
    }
  }
  function shooting(g, { images, t, width, floor }) {
    const round = Math.floor(t / 13000);
    const k = ((t % 13000) - 3000 * luck(round, 31)) / 1500;
    if (k < 0 || k > 1) return;
    const [x0, y0] = [width * (0.55 + 0.6 * luck(round, 32)), floor * (0.03 + 0.12 * luck(round, 33))];
    put(g, images.star, x0 - width * 0.62 * k, y0 + floor * 0.2 * k, 17, -0.14, 1, soft(k, 0.25));
  }

  const DAY = {
    japon(g, now) { fall(g, now, ['petal-1', 'petal-2', 'petal-1'], { many: 11, size: 8.5, secs: 11, wind: -0.35 }); fall(g, now, ['leaf-1', 'leaf-2'], { many: 2, size: 11, secs: 13, wind: -0.5 }); },
    ouest(g, now) { fall(g, now, ['leaf-3'], { many: 3, size: 9, secs: 10, wind: 0.7 }); weed(g, now); },
    hiver(g, now) { fall(g, now, ['flake-2'], { many: 22, size: 4.6, secs: 13, wind: -0.16, tumble: 0 }); fall(g, now, ['flake-1'], { many: 6, size: 7, secs: 15, wind: -0.2, tumble: 0 }); },
    maree(g, now) { gulls(g, now); fall(g, now, ['feather'], { many: 1, size: 9, secs: 22, wind: 0.3 }); rise(g, now, 'bubble', { many: 5, size: 7, secs: 13 }); },
  };
  const LIT = {
    braise(g, now) { rise(g, now, 'ember', { many: 11, size: 6, secs: 8, glow: 0.7 + 0.3 * now.dusk }); },
    minuit(g, now) { shooting(g, now); moths(g, now); },
  };
  const some = (all) => (g, now) => {
    if (!all[now.isle] || now.whole <= 0) return;
    g.save();
    g.globalAlpha = now.whole;
    all[now.isle](g, now);
    g.restore();
  };

  globalThis.Weather = { draw: some(DAY), shine: some(LIT) };
})();
