// What the new app (Phone.shell) is told of one's own island, for its other screens: its state, and pictures of it alone on nothing, by day and in
// the evening. The app also lays one before the living island while that is still coming, exactly where it will be. The shapes of both are in
// src/game/messages.ts.
'use strict';

const PICTURE = 720; // pixels wide
const AIR = 0.02; // round what is painted, in shares of its width

let toldAt = -1e9;
let telling = 0;
// At most twice a second; what holds when the time has come is what is sent.
function tellIsland() {
  if (!Phone.shell || telling) return;
  telling = setTimeout(() => {
    telling = 0;
    toldAt = now();
    Phone.tell({ type: 'island', island: islandState() });
  }, Math.max(0, toldAt + 500 - now()));
}

function islandState() {
  const { pieces, shelf, bank, walked, seen, linked, finger, book, isles, everywhere } = mine();
  const told = (one) => ({
    pieces: one.pieces.map(({ id, x, y, paint, order }) => ({ id, x, y, paint, order })),
    shelf: one.shelf.map(({ id, paint, order }) => ({ id, paint, order })),
  });
  return {
    ...told({ pieces, shelf }),
    isle: isleOf(mine()), isles: Object.fromEntries(Object.entries(isles || {}).map(([id, one]) => [id, told(one)])), everywhere: Boolean(everywhere),
    bank, walked, seen, linked: Boolean(linked), finger: Boolean(finger), evening: chosen ?? darkOn(allOwned(mine())), big: shown === 'big',
    book, who: pieces.flatMap((p) => p.who || []), places: PLACES - pieces.length,
  };
}

// Draws on another canvas as if that were the screen: the whole game draws with ctx, the camera and the screen's size. Nothing that is
// only on its way is seen there, and nobody is out.
// The « - 0 » make numbers of their own: Android's web view of early 2025 (Chrome 133) lets a fraction that was put aside change along with
// the variable it came from, and the screen then kept the portrait's size.
function elsewhere(view, draws) {
  const was = [ctx, cam, glide, lean, width - 0, height - 0, dusk - 0, ground, drag, landing, flights, stamps, replay, outings, roam];
  [ctx, cam, glide, lean, width, height, dusk, ground, drag, landing, flights, stamps, replay, outings, roam] = [view.g, view.cam, null, { x: 0, y: 0 }, view.ground.w * view.cam.z, view.ground.h * view.cam.z, view.dusk, view.ground, null, null, [], [], null, [], null];
  try {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draws();
  } finally {
    [ctx, cam, glide, lean, width, height, dusk, ground, drag, landing, flights, stamps, replay, outings, roam] = was;
  }
}

// A canvas round these pieces, a little finer than the picture, so that this is only ever made smaller; room above for smoke, below for
// the fall. sheets: where it is noted, to be emptied.
function frameRound(pieces, sheets) {
  const form = landOf(pieces);
  let [x0, x1, y0, y1] = [form.outer.left * U, form.outer.right * U, form.outer.back * U, form.outer.tip * U];
  for (const piece of pieces) {
    const at = worldOf(piece);
    const [bx, by, bw] = KIND[piece.id].box;
    x0 = Math.min(x0, at.x + (bx - 0.5) * SIDE);
    x1 = Math.max(x1, at.x + (bx + bw - 0.5) * SIDE);
    y0 = Math.min(y0, at.y + (by - MID) * SIDE);
  }
  const k = (PICTURE * 1.05) / (x1 - x0); // pixels in a point of the world
  [x0, x1, y0, y1] = [x0 - 24, x1 + 24, y0 - 50, y1 + 90];
  const [c, g] = make((x1 - x0) * k, (y1 - y0) * k);
  sheets.push(c);
  return { c, g, form, k, x0, y0, cam: { z: k / dpr, x: (-x0 * k) / dpr, y: (-y0 * k) / dpr }, ground: { canvas: c, x: x0, y: y0, w: c.width / k, h: c.height / k, form } };
}

// The land with its ways; answers the flowers along its shore, which are drawn with the pieces.
function paintLand({ g, form, k, x0, y0 }, pieces) {
  const at = { U: U * k, ox: -x0 * k, oy: -y0 * k };
  Land.draw(g, landArt, form, at);
  const strands = Land.ways(pieces.filter(finished).map(wayOf));
  const paved = strands.map((strand) => Land.paving([strand], form));
  for (const layer of ['earth', 'stones']) for (const lane of paved) for (const one of lane[layer]) putLane(g, one, at.U, at.ox, at.oy);
  return Land.wild(form, pieces.map(({ x, y }) => ({ x, y })), strands, { clear: folkAt(pieces) });
}

// Pieces with water and who lives there, the light of the hour, smoke.
function paintLife(view, pieces, wild, sheets) {
  const t = now();
  const screen = { width: width - 0, height: height - 0 };
  const hung = fit(pieces, false, stage);
  const taken = new Set(pieces.map(keyOf));
  const ponds = pieces.filter((p) => p.id === 'pond' && finished(p)).map((pond) => [pond, streams.get(pond)]);
  elsewhere(view, () => {
    try {
      for (const [pond] of ponds) {
        const out = outlet(pond, view.form, taken);
        streams.set(pond, { flow: 1, now: out, cover: out && coverOf(out) });
      }
      for (const piece of inOrder([...pieces, ...wild])) {
        if (!piece.id) { drawWild(piece, t); continue; }
        const at = standing(piece, t);
        drawPiece(ctx, lookOf(piece, t), at.x, at.y, cam.z);
        if (piece.id === 'pond' && finished(piece)) drawWater(piece, t);
        drawResidents(ctx, piece, t, at, cam.z);
      }
      if (dusk) {
        // The evening's light falls on the whole sheet: it is cut back to what was there, then the lamps are lit.
        const copy = () => make(view.c.width, view.c.height);
        const [mask, m] = copy();
        const [lit, glow] = copy();
        sheets.push(mask, lit);
        m.drawImage(view.c, 0, 0);
        // It falls as on the living one where that hangs: the light is the screen's, laid over the sheet as the camera sees both.
        const k = cam.z / hung.z;
        ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cam.x - hung.x * k), dpr * (cam.y - hung.y * k));
        Air.light(ctx, { width: screen.width, height: screen.height / 0.75, dusk }); // the rose of the clouds below stays below
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        glow.setTransform(dpr, 0, 0, dpr, 0, 0);
        lamps(glow, t, pieces);
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(lit, 0, 0, width, height);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(mask, 0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
      }
      for (const piece of inOrder(pieces)) drawSmoke(piece, t);
    } finally {
      for (const [pond, was] of ponds) {
        free(streams.get(pond)?.cover?.canvas);
        if (was) streams.set(pond, was); else streams.delete(pond);
      }
    }
  });
}

// What is painted, with a little air round it, PICTURE pixels wide; and where the camera's frame of these pieces lies in it.
function cutOut({ c, g, k: fine, x0, y0 }, pieces, sheets) {
  const { data } = g.getImageData(0, 0, c.width, c.height);
  let [left, right, top, bottom] = [c.width, 0, c.height, 0];
  for (let y = 0; y < c.height; y += 1) {
    for (let x = 0; x < c.width; x += 1) {
      if (data[(y * c.width + x) * 4 + 3] <= 8) continue; // what nobody can see
      left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = y + 1;
    }
  }
  const [w, h] = [right - left, bottom - top];
  const air = AIR * w;
  const k = PICTURE / (w + 2 * air);
  const [cut, to] = make(PICTURE, Math.round((h + 2 * air) * k));
  sheets.push(cut);
  to.imageSmoothingQuality = 'high';
  to.drawImage(c, left, top, w, h, air * k, air * k, w * k, h * k);
  const [left0, top0] = [x0 + (left - air) / fine, y0 + (top - air) / fine];
  const [x, right1, y, bottom1] = boundsOf(pieces);
  return { cut, lies: { x: x - left0, y: y - top0, w: right1 - x, h: bottom1 - y, unit: k * fine } };
}

// The island on the screen as it stands, by day, on a canvas of its own: for « Tes îles » (voyage.js). The land is not made again, so it is there at once.
const SIGHT = 720;
function sightNow() {
  const pieces = [...S.pieces];
  let [x0, x1, y0, y1] = boundsOf(pieces);
  [x0, x1, y0, y1] = [x0 - 6, x1 + 6, y0 - 26, y1 + 10];
  const k = SIGHT / (x1 - x0);
  const [c, g] = make(SIGHT, (y1 - y0) * k);
  g.imageSmoothingQuality = 'high';
  for (const sheet of [ground, laneSheet]) g.drawImage(sheet.canvas, (sheet.x - x0) * k, (sheet.y - y0) * k, sheet.w * k, sheet.h * k);
  const view = { c, g, form: ground.form, k, cam: { z: k / dpr, x: (-x0 * k) / dpr, y: (-y0 * k) / dpr }, ground: { ...ground, canvas: c, x: x0, y: y0, w: c.width / k, h: c.height / k }, dusk: 0 };
  paintLife(view, pieces, ground.wild, []);
  return c;
}

const asText = (blob) => new Promise((done, failed) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result);
  reader.onerror = failed;
  reader.readAsDataURL(blob);
});

const breathe = (ms = 0) => new Promise((go) => setTimeout(go, ms));
const LATER = 1500;
const sent = new Map(); // what the app has a picture of, by day (false) and in the evening (true)
let turns = 0;

// The pictures of the island as it is that the app has not had yet: the one of this hour, and a little later the one of the other light, for the
// app may be opened next in that. wait: until nothing moves on the screen any more. They are given up as soon as they are not wanted, or asked
// for again.
async function sendPictures(wait = 0, wanted = () => true) {
  if (!Phone.shell || !ground) return;
  const turn = ++turns;
  const still = () => turn === turns && wanted();
  await breathe(wait);
  const evening = chosen ?? darkOn(allOwned(mine()));
  await sendPicture(evening, still);
  if (!hasEvenings(allOwned(mine()))) return;
  await breathe(LATER);
  await sendPicture(!evening, still);
}

// Made in four goes, so that none of them holds the page for long (Safari makes the PNG while one waits).
async function sendPicture(evening, wanted) {
  if (!wanted()) return;
  const pieces = [...mine().pieces];
  const isle = isleOf(mine());
  if (worn !== isle) return; // a friend's island is there, with other pictures
  const what = JSON.stringify([isle, pieces.map(({ id, x, y, paint }) => [id, x, y, paint]), evening && [stage, width, height]]); // the light of the evening goes by where it hangs
  if (sent.get(evening) === what) return;
  const sheets = [];
  try {
    if (pale()) makePictures();
    const view = { ...frameRound(pieces, sheets), dusk: evening ? 1 : 0 };
    const wild = paintLand(view, pieces);
    await breathe();
    if (!wanted()) return;
    paintLife(view, pieces, wild, sheets);
    await breathe();
    if (!wanted()) return;
    const { cut, lies } = cutOut(view, pieces, sheets);
    await breathe();
    if (!wanted()) return;
    const uri = await asText(await new Promise((done) => cut.toBlob(done, 'image/png')));
    if (!wanted()) return;
    sent.set(evening, what);
    Phone.tell({ type: 'picture', uri, w: cut.width, h: cut.height, evening, lies });
  } catch (error) { // a page that may not read its own canvas has no picture to give
    console.warn('No picture of the island', error);
  } finally {
    free(...sheets);
  }
}
