// The island's two legs: painted roots that come out of the rock, bend at a knee and stand in walking boots.
//   Legs.prepare({ make, leg, boot, front })     at the start, and when canvases were lost; front: the boot without its opening, which goes over the leg
//   Legs.draw(g, { hip, rock, foot, turn, bootW, side, lift, z, bend })   one leg with its boot, in screen points; the island is drawn over it
//                                                afterwards. rock: how much of it that hides. bend is signed: how far the knee goes to the right
//   Legs.shadow(g, leg, ground)                  the shade of a boot on what it stands on
'use strict';

globalThis.Legs = (() => {
  // The painted leg, art/leg.webp. In shares of its height: where the thigh begins, below the crown of roots, and the last row that is used. In shares
  // of its width: its middle line at both, and how wide the shin is.
  const LEG = { thigh: 0.3, cut: 0.945, from: 0.486, to: 0.474, shin: 0.262 };
  // The opening of the painted boot, art/boot.webp: its middle and its width in shares of the picture.
  const BOOT = { x: 0.676, y: 0.137, wide: 0.471 };
  const PRESSED = 0.42; // how short it is pressed at most, in shares of its own length
  const STEPS = 44;
  const SLICE = 2; // points

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  let art = null; // the leg with its shades
  let boot = null;
  let front = null;
  let soft = null; // the shade under a boot

  function prepare({ make, leg, ...given }) {
    ({ boot, front } = given);
    const { width: w, height: h } = leg;
    const [c, p] = make(w, h);
    p.drawImage(leg, 0, 0);
    p.globalCompositeOperation = 'source-atop';
    // It comes out of the shade of the rock and goes down into the shade of the boot.
    for (const [from, to, colour] of [[LEG.thigh + 0.16, LEG.thigh, '58,28,30'], [LEG.cut - 0.13, LEG.cut - 0.02, '40,18,12']]) {
      const shade = p.createLinearGradient(0, from * h, 0, to * h);
      shade.addColorStop(0, `rgba(${colour},0)`);
      shade.addColorStop(1, `rgba(${colour},0.5)`);
      p.fillStyle = shade;
      p.fillRect(0, to < from ? 0 : from * h, w, to < from ? from * h : h);
    }
    art = c;
    const [s, q] = make(128, 128);
    const fade = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(104,88,112,1)');
    fade.addColorStop(0.5, 'rgba(104,88,112,0.66)');
    fade.addColorStop(1, 'rgba(104,88,112,0)');
    q.fillStyle = fade;
    q.fillRect(0, 0, 128, 128);
    soft = s;
  }

  // The painted leg for a boot of this width: its width and its height, in points.
  const sizeOf = (bootW) => { const wide = (bootW * BOOT.wide * 0.88) / LEG.shin; return { wide, tall: (wide * art.height) / art.width }; };

  // The leg's middle line: a bent curve from the hip to just above the collar, then straight into the boot along its own axis.
  // Each point has x, y, the way it goes (tx, ty) and its distance d from the hip.
  function spine(hip, ankle, turn, bend, cuff) {
    const up = { x: Math.sin(turn), y: -Math.cos(turn) };
    const end = { x: ankle.x + up.x * cuff, y: ankle.y + up.y * cuff };
    // Boots pulled in: there is still a short root to fill the collar.
    const top = { x: hip.x, y: Math.min(hip.y, end.y - 14) };
    const drop = Math.max(14, end.y - top.y);
    const chord = Math.hypot(end.x - top.x, drop);
    const k = clamp(bend, -0.42 * chord, 0.42 * chord);
    const p = [top, { x: top.x + k * 1.2, y: top.y + drop * 0.44 }, { x: end.x + up.x * drop * 0.34 + k * 0.8, y: end.y + up.y * drop * 0.34 }, end];
    const points = [];
    let d = 0;
    const add = (x, y, tx, ty) => {
      const long = Math.hypot(tx, ty) || 1;
      const last = points[points.length - 1];
      if (last) d += Math.hypot(x - last.x, y - last.y);
      points.push({ x, y, tx: tx / long, ty: ty / long, d });
    };
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const u = 1 - t;
      const mix = (a) => u * u * u * p[0][a] + 3 * u * u * t * p[1][a] + 3 * u * t * t * p[2][a] + t * t * t * p[3][a];
      const way = (a) => u * u * (p[1][a] - p[0][a]) + 2 * u * t * (p[2][a] - p[1][a]) + t * t * (p[3][a] - p[2][a]);
      add(mix('x'), mix('y'), way('x'), way('y'));
    }
    for (let i = 1; i <= 3; i++) add(end.x - (up.x * cuff * i) / 3, end.y - (up.y * cuff * i) / 3, -up.x, -up.y);
    return points;
  }

  // The painting, slice by slice along that line. Behind the rock the thigh goes on, mirrored, so that it has no end there. From the edge of the
  // rock down it is drawn out or pressed together to the length that is there, and gets thinner or thicker with that, like rubber. Of a leg that is
  // pulled in only the lower end looks out.
  function root(g, points, { rock, bootW }) {
    const long = points[points.length - 1].d;
    const { wide, tall } = sizeOf(bootW);
    const hidden = Math.min(rock, long * 0.45);
    const first = Math.max(LEG.thigh, LEG.cut - (long - hidden) / (PRESSED * tall));
    const pull = (long - hidden) / ((LEG.cut - first) * tall);
    const thick = wide * clamp(pull ** -0.3, 0.85, 1.2);
    const rowAt = (d) => first + (d < hidden ? (hidden - d) / tall : ((d - hidden) / (long - hidden)) * (LEG.cut - first));
    const slices = [];
    for (let d = 0, i = 1; d < long; d += SLICE) {
      const middle = Math.min(long, d + SLICE / 2);
      while (i < points.length - 1 && points[i].d < middle) i++;
      const [a, b] = [points[i - 1], points[i]];
      const t = clamp((middle - a.d) / (b.d - a.d || 1), 0, 1);
      slices.push({ d, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), angle: Math.atan2(lerp(a.ty, b.ty, t), lerp(a.tx, b.tx, t)) - Math.PI / 2 });
    }
    slices.forEach(({ d, x, y, angle }, n) => {
      const row = rowAt(d);
      // A little more than a slice, and more of it in a bend: no gaps on the outside.
      const deep = SLICE + 1.2 + Math.min(0.4, Math.abs((slices[n + 1] || slices[n]).angle - angle)) * thick * 0.55;
      const rows = Math.max(0.002, d < hidden ? deep / tall : rowAt(Math.min(long, d + deep)) - row);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.drawImage(art, 0, row * art.height, art.width, rows * art.height, -lerp(LEG.from, LEG.to, clamp((row - LEG.thigh) / (LEG.cut - LEG.thigh), 0, 1)) * thick, -SLICE / 2, thick, deep);
      g.restore();
    });
  }

  // Rubber-hose springiness on top of the walk's bend: a leg that carries weight bows outwards, most when the foot is right under it.
  function springy({ hip, foot, side, z, lift, bend }) {
    const load = clamp(1 - Math.abs(foot.x - hip.x - side * 6 * z) / (32 * z), 0, 1);
    const high = clamp(lift / (30 * z), 0, 1);
    return bend + side * Math.min(13 * z, Math.hypot(foot.x - hip.x, foot.y - hip.y) * (0.05 + 0.07 * load)) * (1 - high);
  }

  function draw(g, leg) {
    const { hip, foot, turn, bootW } = leg;
    const bootH = (bootW * boot.height) / boot.width;
    const put = (image) => {
      g.save();
      g.translate(foot.x, foot.y);
      g.rotate(turn);
      g.drawImage(image, -bootW / 2, -bootH, bootW, bootH);
      g.restore();
    };
    // The end of the leg, from the middle of the sole: under the front rim.
    const [dx, dy] = [(BOOT.x - 0.5) * bootW, (BOOT.y + 0.2 - 1) * bootH];
    const ankle = { x: foot.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: foot.y + dx * Math.sin(turn) + dy * Math.cos(turn) };
    put(boot);
    const straight = clamp((ankle.y - hip.y) / (0.45 * (LEG.cut - LEG.thigh) * sizeOf(bootW).tall), 0, 1); // a leg that is pulled in does not bend
    root(g, spine(hip, ankle, turn, springy(leg) * straight ** 2, bootH * 0.36), leg);
    put(front);
  }

  function shadow(g, { foot, lift, bootW }, ground) {
    const high = clamp(lift / (bootW * 0.8), 0, 1);
    const w = bootW * 1.24 * (1 - 0.4 * high);
    const h = w * 0.2;
    const alpha = g.globalAlpha;
    g.globalAlpha = alpha * 0.8 * (1 - 0.65 * high);
    // Under the sole and a little to the lower right, away from the light.
    g.drawImage(soft, foot.x - w / 2 + bootW * 0.06, ground - h * 0.5, w, h);
    g.globalAlpha = alpha;
  }

  return { prepare, draw, shadow };
})();
