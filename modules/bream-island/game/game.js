// Bream, the island. One canvas: sky, island, a hand of drawings. Steps let Bream, a fish with a brush for a tail, paint the oldest drawing; the
// island puts its boots on for it. land.js makes the land, air.js the sky and the smoke, water.js the brook and the fall, legs.js the legs;
// paper.js is what lies over it all, menu.js the menu and Apple Health, steps.js and phone.js what comes from the phone.
'use strict';

const W = 190; // width of a piece's land at zoom 1, in points
const SIDE = (W * 1024) / 880; // side of its square picture
const MID = 560 / 1024; // height of the lawn's middle in the picture
const U = W / 2; // the unit of land.js
const ROWS = 12; // x + y goes from 0 to this
const BROAD = 3; // x - y goes from -3 to 3
const PLACES = 41; // as many as a postcard can tell: src/rules/card.ts
const PACE = 900; // steps a second while the button that walks is held
const INK = '#3A2718';
const CREAM = '#FFF6E3';
const PAPER = '#FFF9EC';
const FONT = window.LETTERS.family;

const measured = (p) => window.ISLE_ASSETS[p.isle]?.pieces[p.id] ?? window.ASSETS.pieces[p.id]; // a drawing for one island alone is measured there
const KINDS = window.PIECES.filter(measured).map((p) => ({ ...p, ...measured(p) })); // as they look on the island on the screen: dress in voyage.js
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
let CARDS = []; // the hand of the island on the screen: voyage.js
const upgradeOf = (id) => KINDS.find((k) => k.on === id && (!k.isle || k.isle === worn));
const rootOf = (id) => (KIND[id].on ? rootOf(KIND[id].on) : id);

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d'); // for the app's picture of the island it is another's for a moment: portrait.js
const IMG = {};
// A picture of a piece, and where in its square it lies, for it is stored cut to what is painted (pieces.js): [image, x, y, w, h], in shares of
// the square. more: nothing for the painting, or '-ink', '-lit', '-body'.
const artOf = ({ art, cut = [0, 0, 1, 1] }, more = '') => [IMG[`${art}${more}`], ...cut];
const PLACE = { art: 'place', ...window.ASSETS.place }; // a free place has a picture like a piece's, in ink only

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const count = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
// The clock of all that moves. While the film is drawn for sending (video.js) it goes by pictures; afterwards it goes on from there.
let still = null;
let ahead = 0;
const now = () => still ?? performance.now() + ahead;
// How far something still is from where it belongs, s seconds after it was `off` away and `speed` fast: it comes home without swinging past.
const spring = (off, speed, s, pull = 14) => (off + (speed + pull * off) * s) * Math.exp(-pull * s);
const quiet = window.matchMedia('(prefers-reduced-motion: reduce)'); // then nothing hops, sways or zooms

function make(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')];
}

// Safari allows only so much canvas memory and frees it late: a sheet that is done with is emptied at once.
function free(...sheets) {
  for (const c of sheets) if (c) c.width = c.height = 0;
}

// ---------------------------------------------------------------- what is kept

// Who moves into a painted piece: its own folk if they are not on the island yet, else whoever has no home so far. They stay when their
// house grows. When all have a home, the second one of a large house moves over. Who lives in a drawing on the shelf stays with it.
function moveIn(piece, pieces = S.pieces, shelf = S.shelf) {
  const here = new Set([...pieces, ...shelf].flatMap((p) => p.who || []));
  piece.who = (KIND[piece.id].who || []).map(([name], i) => {
    const one = piece.who?.[i] || [name, ...Object.keys(window.PEOPLE).filter((other) => !window.PEOPLE[other].isle)].find((other) => !here.has(other))
      || (i ? undefined : pieces.find((p) => p !== piece && p.who?.length > 1)?.who.pop());
    here.add(one);
    return one;
  }).filter(Boolean);
}

function painted(list) {
  const pieces = list.map(([id, x, y], i) => ({ id, x, y, paint: KIND[id].steps, order: i }));
  for (const piece of pieces) moveIn(piece, pieces, []);
  return pieces;
}

// pieces: { id, x, y, paint: steps it has had, order, day: when it was laid, for film.js, who }. shelf: the same, put away: their cards bring them back as they were. bank: steps that no drawing has had yet. walked: all that the finger has walked.
// isle: which island this is, isles: one's others, by id, each { pieces, shelf }; everywhere: all are open, to try them (voyage.js). order: the
// next drawing's number, on whichever island: no two have the same but those that were there from the beginning, 0 to 2.
// seen: a drawing has been placed. day: the steps of this day, { key, phone, finger }. linked: Apple Health may be read; book: which of its steps
// have been counted (steps.js). finger: in the app too the button walks. hints: what has been said often enough; laid: the app has laid the first
// drawing, and no card has been carried yet.
const fresh = (old) => ({
  ...begun('home'), isle: 'home', isles: {}, order: 3, bank: 0, walked: 0, seen: false, day: null, hints: {},
  // Whoever starts again keeps the link, and this day counts once more.
  linked: Boolean(old?.linked), book: old?.linked ? Steps.begin() : null, finger: Boolean(old?.finger),
});

// A long game, to look at.
const grown = () => ({
  ...fresh(), seen: true, walked: 8450, day: { key: Clock.day(), phone: 0, finger: 8450 },
  pieces: painted([['moulin', 0, 0], ['botte', 1, 0], ['maison-3', 0, 1], ['prairie', 1, 1], ['verger', 2, 1], ['garden', 1, 2], ['fontaine', 2, 2], ['serre', 3, 2], ['boulangerie', 2, 3], ['kiosque', 3, 3], ['pond', 4, 3]]),
  order: 11,
});

let shown = 'own'; // which island is on the screen: own, big, or visit, a friend's, of which nothing is kept
const finished = (p) => p.paint > KIND[p.id].steps - 0.5;
const kept = {}; // both islands, while the page is open: it may not be allowed to store anything, or the storage may be full

const sound = (s) => s?.pieces?.length > 0 && s.pieces.every((p) => KIND[p.id] && Number.isInteger(p.x) && Number.isInteger(p.y) && p.paint >= 0) && s.bank >= 0;
// The other islands: one that is not whole begins anew when one comes there again.
const tidy = (isles) => Object.fromEntries(Object.entries(isles && typeof isles === 'object' ? isles : {}).filter(([, one]) => sound({ ...one, bank: 0 }) && Array.isArray(one.shelf))
  .map(([id, one]) => [id, { pieces: one.pieces, shelf: one.shelf.filter((p) => KIND[p?.id] && p.paint >= 0) }]));
function load() {
  if (kept[shown]) return kept[shown];
  const anew = shown === 'big' ? grown() : fresh();
  for (const text of Phone.saved(shown)) {
    try {
      const s = { ...anew, ...JSON.parse(text) };
      if (!sound(s)) continue;
      s.shelf = (Array.isArray(s.shelf) ? s.shelf : []).filter((p) => KIND[p?.id] && p.paint >= 0);
      s.isles = tidy(s.isles);
      for (const piece of s.pieces) if (!piece.who && finished(piece)) moveIn(piece, s.pieces, s.shelf);
      if (s.linked && !Steps.sound(s.book)) s.book = Steps.begin();
      return s;
    } catch { /* a broken save: the one before it */ }
  }
  return anew;
}

let S = load();

function save(island = S, slot = shown) {
  if (slot === 'visit' || slot === 'film') return;
  kept[slot] = island;
  Phone.save(slot, JSON.stringify(island, (key, value) => (key.startsWith('_') ? undefined : value)));
  if (slot === 'own') tellIsland();
}

// One's own island, whatever is on the screen. It was saved before another one came.
const mine = () => (shown === 'own' ? S : kept.own);

function today() {
  const key = Clock.day();
  if (S.day?.key !== key) S.day = { key, phone: 0, finger: 0 };
  return S.day;
}

// ---------------------------------------------------------------- places

const valid = (x, y) => x >= 0 && y >= 0 && Math.abs(x - y) <= BROAD && x + y <= ROWS;
const around = ({ x, y }) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => valid(a, b)).map(([a, b]) => ({ x: a, y: b }));
const same = (a, b) => a.x === b.x && a.y === b.y;
const pieceAt = (cell, list = S.pieces) => list.find((p) => same(p, cell));
const worldOf = ({ x, y }) => ({ x: ((x - y) * W) / 2, y: ((x + y) * W) / 4 });
const byDepth = (a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x; // whole places and points between them

// In how many parts these cells lie: what touches side by side is one.
function partsOf(cells) {
  const seen = [];
  let parts = 0;
  for (const cell of cells) {
    if (seen.includes(cell)) continue;
    parts += 1;
    for (let i = seen.push(cell) - 1; i < seen.length; i += 1) {
      for (const next of around(seen[i])) { const one = pieceAt(next, cells); if (one && !seen.includes(one)) seen.push(one); }
    }
  }
  return parts;
}
// The island stays in one part. One that has come apart (a version that was only tried out let it) comes no further apart, and can be joined again.
const staysWhole = (cells) => partsOf(cells) <= partsOf(S.pieces);

// Free places that touch a piece and would leave the island in one part.
function freePlaces(others) {
  const found = [];
  const whole = staysWhole(others); // then one more beside them changes nothing
  for (const piece of others) {
    for (const cell of around(piece)) if (!pieceAt(cell, S.pieces) && !pieceAt(cell, found) && (whole || staysWhole([...others, cell]))) found.push(cell);
  }
  return found;
}

const drawings = () => S.pieces.filter((p) => !finished(p)).sort((a, b) => a.order - b.order);
// What these still take, all together.
const owing = () => drawings().reduce((sum, p) => sum + KIND[p.id].steps - p.paint, 0);

// One at a time: while a drawing waits for steps that nobody has walked yet, no other is begun on that island. The card of one that was painted
// before it was put away may still bring it back.
const waits = () => owing() > S.bank + 0.5;
function mustWait(id) {
  const back = storedFor(id).at(-1);
  return !(back && finished(back)) && waits();
}

// ---------------------------------------------------------------- screen and camera

let width = 390;
let height = 844;
let dpr = 1;
let safe = { top: 0, bottom: 0 };
let cam = { z: 1, x: 195, y: 200 };
let glide = null; // { from, to, at, ms, sky: how small the sun was when the finger had the view, back: from there to the whole island }

let lean = { x: 0, y: 0 }; // how far the island hangs from the camera's place in this picture: floating, coming down to walk

// Behind a screen of the app the island is alone, on clear ground: nothing of the game is there, and no finger touches it. It hangs between
// top and bottom, points of the page, all of it or (near) close by the drawing that is being painted. low: below that the app has something.
let alone = Phone.shell ? { top: 90, bottom: 430, near: false } : null; // walks: on its legs, while a real walk goes on
let stage = { top: 90, bottom: 430 }; // where it last hung as a whole: its picture is made for there
let whole = alone ? 0 : 1; // how much of the game is there around it, 0 to 1: it comes and goes when the island is entered and left

const toScreen = (w) => ({ x: w.x * cam.z + cam.x + lean.x, y: w.y * cam.z + cam.y + lean.y });
const toWorld = (x, y) => ({ x: (x - cam.x - lean.x) / cam.z, y: (y - cam.y - lean.y) / cam.z });

const cardsTop = () => height - safe.bottom - 124;
const TABS = 36; // what the sorts take above the cards (paper.js)
const handTop = () => cardsTop() - (sorts().length > 1 ? TABS : 0);

// The land these pieces need, all the way out; the last one is kept.
let settled = { key: '', form: null };
function landOf(cells) {
  const key = cells.map(keyOf).sort().join(' ');
  if (settled.key !== key) settled = { key, form: Land.shape(cells.map(({ x, y }) => ({ x, y }))) };
  return settled.form;
}

// What the camera has to show of these cells (pieces, and free places beside them): [left, right, top, bottom], tree tops and rock included.
function boundsOf(cells) {
  const { left, right, back, tip } = landOf(cells.filter((cell) => cell.id)).outer;
  let [x0, x1, y0, y1] = [left * U, right * U, back * U, tip * U];
  for (const cell of cells) {
    const at = worldOf(cell);
    if (cell.id) { y0 = Math.min(y0, at.y + (KIND[cell.id].box[1] - MID) * SIDE); continue; }
    x0 = Math.min(x0, at.x - U); x1 = Math.max(x1, at.x + U);
    y0 = Math.min(y0, at.y - U / 2); y1 = Math.max(y1, at.y + U);
  }
  return [x0, x1, y0, y1];
}

// The camera that shows them. up: with room for its legs under the island. on: alone between a top and a bottom; there the app lays its
// picture by the same rule (src/game/lying.ts).
let stands = false;
let framed = []; // the free places it shows
const LEGS = 112; // how far the rock is above the soles then
const strolls = () => Boolean(alone?.walks);
// Alone it has less room: shorter legs, and the soles just above what the app lays below it.
const legRoom = () => (strolls() ? clamp((alone.bottom - alone.top) * 0.27, 54, LEGS) : LEGS);
function fit(cells, up = stands, on = alone) {
  const [x0, x1, y0, y1] = boundsOf(cells);
  const top = on ? on.top : up ? safe.top + 62 : Math.max(safe.top + 66, Math.min(96, height * 0.114));
  const legged = up && (!on || on.walks);
  const bottom = on ? (legged ? footing() - legRoom() : on.bottom) : reel ? height - REEL.foot : Math.min(up ? footing() - LEGS : bankTop() + 16, handTop() - Menu.room());
  const z = clamp(Math.min((width - (on ? 48 : 14)) / (x1 - x0), (bottom - top) / (y1 - y0)), 0.25, 1.45);
  return { z, x: width / 2 - ((x0 + x1) / 2) * z, y: top + (bottom - top - (y1 - y0) * z) * (legged ? 1 : on ? 0.5 : 0.46) - y0 * z };
}

// Alone and near: the drawing that is being painted fills the middle, or the one that has just been finished.
function besideIt() {
  const piece = replay?.piece || party?.piece || drawings()[0];
  const all = fit(S.pieces, false);
  if (!piece) return all;
  const [bx, by, bw, bh] = KIND[piece.id].box;
  const at = worldOf(piece);
  const { top, bottom } = alone;
  const z = clamp(Math.min(((bottom - top) * 0.66) / (bh * SIDE), (width * 0.66) / (bw * SIDE)), all.z, 1.6);
  return { z, x: width / 2 - (at.x + (bx + bw / 2 - 0.5) * SIDE) * z, y: (top + bottom) / 2 - (at.y + (by + bh / 2 - MID) * SIDE) * z };
}

// Close by, what stands at the edge of the island is not brought to the middle: there half of the picture would be sky. As much of the island
// stays in sight as may be, with x (in the world) no further than `far` points from the middle.
function leaning(x, z, far) {
  const [left, right] = [ground.form.outer.left * U, ground.form.outer.right * U];
  const half = width / 2 / z - 16 / z; // a little air beyond the edge
  const middle = right - left < 2 * half ? (left + right) / 2 : clamp(x, left + half, right - half);
  return width / 2 - clamp(middle, x - far / z, x + far / z) * z;
}

// A drawing that has just been painted or touched, whole, in the middle of what the hand leaves free.
function closeUp(piece, z = clamp(fit(S.pieces, false).z * 1.35, cam.z, 1.5)) {
  const at = worldOf(piece);
  const [bx, by, bw, bh] = KIND[piece.id].box;
  return { z, x: leaning(at.x + (bx + bw / 2 - 0.5) * SIDE, z, clamp((width - bw * SIDE * z) / 2 - 16, 0, width * 0.24)), y: lerp(safe.top + 60, handTop(), 0.55) - (at.y + (by + bh / 2 - MID) * SIDE) * z };
}

// Someone who lives here, close by: the feet a little below the middle, so that there is air for what is said.
function closeTo(one) {
  const to = closeOn(one);
  const kind = mayGrow();
  if (!kind) return to;
  // The button that makes the drawing larger is under it, not over it.
  const [, by, , bh] = KIND[one.piece.id].box;
  const edge = (v) => to.y + (worldOf(one.piece).y + (v - MID) * SIDE) * to.z;
  const over = edge(by + bh) + 6 - growButton(kind).y;
  return { ...to, y: to.y - clamp(over, 0, Math.max(0, edge(by) - safe.top - 10)) };
}
function closeOn({ piece, name }) {
  const wide = fit(S.pieces, false).z;
  if (!name) return closeUp(piece, clamp(wide * 1.75, 1.2, 1.8));
  const z = clamp(wide * 1.9, 1.3, 2);
  const at = worldOf(piece);
  const feet = feetOf(piece, name);
  return { z, x: leaning(at.x + feet.x, z, width * 0.24), y: lerp(safe.top, handTop(), 0.64) - (at.y + feet.y) * z };
}

function frameIsland(extra = [], jump = false, ms = 600) {
  framed = extra;
  hangAgain = true;
  const sky = roam || glide?.sky !== undefined ? smallSky() : undefined;
  roam = null; // whatever has the view now, it is not the finger
  if (touch?.mode === 'roam') touch.mode = 'none';
  const to = alone?.near ? besideIt() : quiet.matches || alone ? fit([...S.pieces, ...extra]) : party ? closeUp(party.piece) : meeting && !meeting.left ? closeTo(meeting) : fit([...S.pieces, ...extra]);
  if (jump || quiet.matches) { cam = to; glide = null; } else glide = { from: { ...cam }, to, at: now(), ms, sky };
  wake();
}

const targetZoom = () => (glide ? glide.to.z : roam ? roam.sharp : cam.z);
// How large the whole island is in the game. Alone behind a screen of the app it hangs smaller, but from there one comes into the game: its land
// and its ways are made for that, so that they are sharp on the way.
const gameZoom = () => fit(S.pieces, false, null).z;
const landZoom = () => (alone ? Math.max(targetZoom(), gameZoom()) : targetZoom());
// The sun and the moon become smaller as the island comes near them. The sky stays as it is while a finger moves the island.
const skyFor = (z) => ease(clamp((1 - z) / 0.06));
const smallSky = () => (roam ? roam.sky : glide?.sky !== undefined ? lerp(glide.sky, skyFor(glide.to.z), ease(clamp((now() - glide.at) / glide.ms))) : skyFor(cam.z));

// The sun hangs on the left and the moon on the right. Where the island, the paper with the steps or a button would hide some of it, it goes over to
// the other side.
const hung = { sun: { aside: false, goes: false, up: 1 }, moon: { aside: false, goes: false, up: 1 } };
let hangAgain = true; // the island does not lie as it did when they were hung
let hungBeside = 0; // how far that paper reached then: it grows with its number
const pillsEnd = () => { if (!figures) return 0; const { x, w } = sparePill(); return x + w; };
const airNow = (t) => {
  const [sun, moon] = [hung.sun, hung.moon].map(({ aside, up }) => ({ aside, up: Math.min(greeted, up, whole) }));
  return { t, dusk, drift: drift.clouds, small: smallSky(), sun, moon };
};

// Under the steps that wait, the three dots or, in the app, the button with the moon.
function underPaper(x, y) {
  const p = sparePill();
  if (figures && x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) return true;
  return (Phone.shell ? [30, 84, 138] : [30]).some((down) => Math.hypot(x - (width - 32), y - safe.top - down) < 20);
}

// How much of it is behind the island or a paper, or in the smoke of a chimney, on that side, 0 to 1.
function hiddenThere(name, aside) {
  const { x, y, wide } = Air.hangs(name, smallSky(), aside);
  let [all, behind] = [0, 0];
  for (let dx = -0.4; dx < 0.45; dx += 0.16) {
    for (let dy = -0.4; dy < 0.45; dy += 0.16) {
      if (Math.hypot(dx, dy) > 0.46) continue;
      const w = toWorld(x + dx * wide, y + dy * wide);
      all += 1;
      if (underPaper(x + dx * wide, y + dy * wide) || S.pieces.some((p) => covers(p, w) || inSmoke(p, w)) || ground.form.inside(w.x / U, (2 * w.y) / U) > 0) behind += 1;
    }
  }
  return behind / all;
}

function moveSunAndMoon(dt) {
  if (Math.abs(pillsEnd() - hungBeside) > 3) hangAgain = true;
  if (hangAgain && !(glide || roam || drag || party || landMoving || flights.length || stand > 0)) {
    hangAgain = false;
    hungBeside = pillsEnd();
    for (const [name, one] of Object.entries(hung)) one.goes = hiddenThere(name, one.aside) > hiddenThere(name, !one.aside) + 0.05;
  }
  for (const [name, one] of Object.entries(hung)) {
    const seen = greeted > 0 && (name === 'sun' ? dusk < 0.7 : dusk > 0.35);
    one.up = one.goes ? (seen ? one.up - dt / 0.35 : 0) : Math.min(1, one.up + dt / 0.9);
    if (one.up <= 0) Object.assign(one, { aside: !one.aside, goes: false, up: seen ? 0 : 1 });
  }
  return hung.sun.goes || hung.moon.goes || hung.sun.up < 1 || hung.moon.up < 1;
}

// ---------------------------------------------------------------- ground: one living land (land.js) around the places in use

const keyOf = ({ x, y }) => `${x},${y}`;
const reach = new Map(); // place -> { x, y, from, k, speed }: land slides out of a neighbour (k 0) to its place (k 1), and back again
let landArt = null;
let landMoving = false;
let ground = null; // { canvas, x, y, w, h: world points, form, wild, loose }
const landSheets = {};

function path(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

// Land goes under every piece, and reaches for the free place a drawing hangs over.
function moveLand(dt) {
  const goals = [...S.pieces];
  if (drag?.target && !pieceAt(drag.target)) goals.push(drag.target);
  const wanted = new Set(goals.map(keyOf));
  const near = (place) => around(place).find((c) => wanted.has(keyOf(c)) && reach.get(keyOf(c))?.k > 0.5);
  for (const { x, y } of goals) {
    if (!reach.has(keyOf({ x, y }))) reach.set(keyOf({ x, y }), { x, y, from: near({ x, y }) || { x, y }, k: 0, speed: 0 });
  }
  landMoving = false;
  for (const [key, place] of reach) {
    const goal = wanted.has(key) ? 1 : 0;
    if (place.k === goal) continue;
    if (!goal && place.k === 1) Object.assign(place, { from: near(place) || place, shrinks: !near(place) }); // beside nothing it goes where it lies
    // On a soft spring: a little past its place, then back. On the way home it is gone when it is in.
    for (let i = 0; i < 2; i += 1) {
      place.speed += ((goal - place.k) * 225 - place.speed * 21.6) * (dt / 2);
      place.k += place.speed * (dt / 2);
    }
    if (goal && Math.abs(1 - place.k) < 0.003 && Math.abs(place.speed) < 0.06) Object.assign(place, { k: 1, speed: 0 });
    if (!goal && place.k <= 0) reach.delete(key);
    landMoving = true;
  }
  return landMoving;
}

// Where the folk of the island stand, or will, on the ground of land.js.
const folkAt = (pieces = S.pieces) => pieces.flatMap(({ id, x, y }) => (KIND[id].who || []).flatMap(([, ...at]) => [at, at[3]]).filter(Boolean).map(([u, v]) => [x - y + ((u - 0.5) * SIDE) / U, x + y + ((v - MID) * SIDE * 2) / U]));

// Draws the land into its own picture: roughly while it moves, sharp once it rests.
// While it grows it is made anew for every picture; large land on a slow phone takes too long for that, and then every other picture keeps the
// one before: what the finger carries goes on smoothly.
let slowLand = false;
function growLand() {
  if (slowLand) { slowLand = false; return; }
  const from = now();
  drawLand(true);
  slowLand = now() - from > 9;
}

function drawLand(rough, zoom = rough ? targetZoom() : landZoom()) {
  const cells = [...reach.values()].map(({ x, y, from, k, shrinks }) => ({ x: lerp(from.x, x, k), y: lerp(from.y, y, k), ...(shrinks && { grown: k }) }));
  const form = rough ? Land.shape(cells) : landOf(cells);
  const { left, right, back, tip } = form.outer;
  const x = left * U - 3;
  const y = back * U - 3;
  const [w, h] = [(right - left) * U + 6, (tip - back) * U + 12];
  const res = Math.min(zoom * dpr * (rough ? 0.6 : 1), 4000 / Math.max(w, h));
  const [c, g] = (landSheets[rough] ||= make(1, 1));
  const [cw, ch] = [Math.ceil(w * res), Math.ceil(h * res)];
  // Growing the picture is slow, so the rough one is made with room to spare.
  if (rough ? c.width < cw || c.height < ch : c.width !== cw || c.height !== ch) { c.width = rough ? cw * 1.3 : cw; c.height = rough ? ch * 1.3 : ch; }
  g.clearRect(0, 0, c.width, c.height);
  Land.draw(g, landArt, form, { U: U * res, ox: -x * res, oy: -y * res });
  ground = { canvas: c, x, y, w: c.width / res, h: c.height / res, form, cells, wild: Land.wild(form, cells, lanes, { rest: !rough, clear: folkAt() }), loose: Land.loose(form) };
}

// ---------------------------------------------------------------- the ways that painted pieces wear between them

let lanes = []; // { key, points, earth, stones, k: 0 not begun, 1 all there }
let lanesFor = '';
let laneSheet = null; // the ones that are all there: { canvas, x, y, w, h }

const wayOf = ({ id, x, y }) => {
  const { way } = KIND[id];
  return { x, y, way: way && [((way[0] - 0.5) * SIDE) / U, ((way[1] - MID) * SIDE * 2) / U] };
};

function putLane(g, { x, y, item, scale, flip }, unit, ox, oy, grown = 1) {
  Land.put(g, item, ox + x * unit, oy + (y / 2) * unit, unit * scale * grown, { flip });
}

// How fine the two sheets are, in pixels for a point of the world.
const fineness = () => [ground, laneSheet].map(({ canvas: c, w }) => c.width / w);

// The view came nearer, and rests: the land is made as fine as it is seen. For whoever wants less motion it comes without a way there.
function sharpen() {
  const wanted = Math.min(landZoom() * dpr, 4000 / Math.max(ground.w, ground.h));
  if (!landMoving && Math.min(...fineness()) < wanted * 0.98) { drawLand(false); keepLanes(); }
}

// The whole island is back, and nothing moves: what was made for the view from near is made as coarse as the game shows it.
function coarsen() {
  if (!touch && !roam) lighten(Math.max(cam.z, gameZoom()));
}

// The large sheets are let go, the rough one of the land that moves too. The ways are looked at as well, for theirs stays large where only the
// land was made anew; and the falls' would become smaller only when most of them is empty.
function lighten(zoom) {
  if (Math.max(...fineness()) < zoom * dpr * 1.02) return;
  drawLand(false, zoom);
  keepLanes(zoom);
  free(landSheets[true]?.[0], ...Object.keys(scratch).filter((name) => name.startsWith('fall')).map((name) => scratch[name][0]));
}

function keepLanes(zoom = landZoom()) {
  const { x, y, w, h } = ground;
  const res = Math.min(zoom * dpr, 4000 / Math.max(w, h));
  const [c, g] = (landSheets.lanes ||= make(1, 1));
  c.width = Math.ceil(w * res);
  c.height = Math.ceil(h * res);
  for (const layer of ['earth', 'stones']) for (const lane of lanes) if (lane.k >= 1) for (const one of lane[layer]) putLane(g, one, U * res, -x * res, -y * res);
  laneSheet = { canvas: c, x, y, w: c.width / res, h: c.height / res };
}

// A new way comes stone by stone; one that leads nowhere any more is gone at once.
function moveLanes(dt) {
  const there = S.pieces.filter((p) => finished(p) && !lifted(p) && landing?.piece !== p);
  const key = there.map((p) => `${p.id} ${keyOf(p)}`).sort().join();
  if (key !== lanesFor) {
    lanesFor = key;
    const form = landOf(S.pieces);
    const mark = ({ key: name, points }) => `${name} ${points[0]} ${points.at(-1)}`;
    const old = new Map(lanes.map((lane) => [mark(lane), lane]));
    lanes = Land.ways(there.map(wayOf)).map((strand) => old.get(mark(strand)) || { ...strand, ...Land.paving([strand], form), k: 0 });
    ground.wild = Land.wild(ground.form, ground.cells, lanes, { clear: folkAt() });
    keepLanes();
  }
  const coming = lanes.filter((lane) => lane.k < 1);
  for (const lane of coming) lane.k = Math.min(1, lane.k + dt / 1.5);
  if (coming.some((lane) => lane.k === 1)) keepLanes();
  return coming.length > 0;
}

function drawLanes() {
  const corner = toScreen(laneSheet);
  ctx.drawImage(laneSheet.canvas, corner.x, corner.y, laneSheet.w * cam.z, laneSheet.h * cam.z);
  const { x, y } = toScreen({ x: 0, y: 0 });
  for (const layer of ['earth', 'stones']) {
    for (const lane of lanes) {
      if (lane.k < 1) for (const one of lane[layer]) { const k = clamp((lane.k * 1.25 - one.share) / 0.25); if (k > 0) putLane(ctx, one, U * cam.z, x, y, back(k)); }
    }
  }
}

// All land at once, without the growing: at the start and after a change of size.
function buildGround() {
  reach.clear();
  for (const { x, y } of S.pieces) reach.set(keyOf({ x, y }), { x, y, from: { x, y }, k: 1, speed: 0 });
  lanes = [];
  lanesFor = null; // their sheet is made anew even where there is no way at all: the old one would stay
  drawLand(false);
  moveLanes(9);
}

// ---------------------------------------------------------------- the paint: a broad wet brush that comes in on the slant over a drawing

const MASK_W = 512; // one picture wide, periodic
const MASK_H = 204;
const EDGE = 116; // row of the mean edge
const PT = MASK_W / SIDE; // mask pixels in a point
const SLANT = 0.45; // how much the edge rises for one step to the right
const LEAN = 0.65; // the fingers lean left as they rise, so that on the slant they point the way the brush goes
// The longer fingers of the brush: where across the picture, half as wide (both in shares of it), how far ahead in points.
const FINGERS = [[0.16, 0.036, 17], [0.47, 0.026, 12], [0.73, 0.046, 21]];
let maskEdge = null;
let maskWet = null;
let waveAt = null;

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMasks() {
  const rnd = random(7);
  const lattice = Array.from({ length: 65536 }, rnd);
  const value = (x, y, period) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = ease(x - xi);
    const fy = ease(y - yi);
    const v = (i, j) => lattice[((((i % period) + period) % period) + j * 257) & 65535];
    return lerp(lerp(v(xi, yi), v(xi + 1, yi), fx), lerp(v(xi, yi + 1), v(xi + 1, yi + 1), fx), fy) * 2 - 1;
  };
  waveAt = (u) => (Math.sin((u * 2 + 0.15) * 2 * Math.PI) * 8 + Math.sin((u * 3 + 0.55) * 2 * Math.PI) * 4) * PT; // large lazy waves, mask pixels
  // A round tip, steep sides and a wide foot.
  const fingerAt = (u) => FINGERS.reduce((sum, [at, wide, far]) => {
    const off = (((u - at + 1.5) % 1) - 0.5) / wide;
    return sum + far * PT * (0.7 * Math.exp(-(off ** 4)) + 0.3 * Math.exp(-((off / 2.4) ** 2)));
  }, 0);
  const [edge, e] = make(MASK_W, MASK_H);
  const [wet, w] = make(MASK_W, MASK_H);
  const a = e.createImageData(MASK_W, MASK_H);
  const b = w.createImageData(MASK_W, MASK_H);
  const far = new Float32Array(MASK_W * MASK_H); // how deep in the paint: mask pixels from the nearest bare paper
  for (let j = 0; j < MASK_H; j++) {
    for (let i = 0; i < MASK_W; i++) {
      const u = i / MASK_W + (LEAN * (EDGE - j)) / MASK_W;
      // Small tears come from noise that also changes with height.
      const rag = value(u * 44, j / 11, 44) * 2.4 * PT + value(u * 128, j / 4.5, 128) * 1.1 * PT;
      const depth = j - EDGE - waveAt(u) + fingerAt(u) - rag;
      const grain = value(u * 256, j / 2, 256);
      let alpha = clamp(depth / 2.4 + 0.5);
      if (depth < 9) alpha = clamp(alpha * (1 + 0.45 * grain));
      // Ahead of the edge the bristles leave streaks on the paper, thinner the further they get.
      const reach = clamp(1 + depth / (9 * PT));
      const fibre = value(u * 110, j / 18, 110) * 0.8 + value(u * 220, j / 6, 220) * 0.5;
      alpha = Math.max(alpha, clamp((fibre + 0.05) * 1.6) * reach * reach * 0.75);
      const k = (j * MASK_W + i) * 4;
      a.data[k] = a.data[k + 1] = a.data[k + 2] = b.data[k] = b.data[k + 1] = b.data[k + 2] = 255;
      a.data[k + 3] = alpha * 255;
      b.data[k + 3] = alpha * (0.92 + 0.16 * grain) * 255;
      far[j * MASK_W + i] = depth > 0 ? MASK_H : 0;
    }
  }
  // Two sweeps measure it, down and up; twice over, so that it joins up where the mask repeats.
  for (const way of [1, -1, 1, -1]) {
    for (let n = 0; n < far.length; n++) {
      const k = way > 0 ? n : far.length - 1 - n;
      const i = k % MASK_W;
      const j = (k - i) / MASK_W - way; // the row just swept
      let d = Math.min(far[k], far[k - i + ((i - way + MASK_W) % MASK_W)] + 1);
      if (j >= 0 && j < MASK_H) {
        for (let dx = -1; dx <= 1; dx++) d = Math.min(d, far[j * MASK_W + ((i + dx + MASK_W) % MASK_W)] + (dx ? 1.41 : 1));
      }
      far[k] = d;
    }
  }
  // Pigment gathers in a rim all along the edge, round the fingers too, then the wet fades over 16 points.
  far.forEach((d, k) => { b.data[k * 4 + 3] *= d < 2.6 * PT ? 1 : 0.78 * (1 - ease(clamp((d / PT - 2.6) / 13.4))); });
  e.putImageData(a, 0, 0);
  w.putImageData(b, 0, 0);
  maskEdge = edge;
  maskWet = wet;
}

const DROPS = (() => {
  const rnd = random(31);
  return Array.from({ length: 30 }, () => ({ u: 0.2 + rnd() * 0.62, far: 6 + rnd() * rnd() * 16, r: 0.5 + rnd() * rnd() * 1.9, beat: rnd() * 6 }));
})();

const spans = {};
// Where the thing begins and ends across the slant: the least and most of y + SLANT * (x - 0.5) over the squares a finger can hit.
function spanOf(kind) {
  if (!spans[kind.id]) {
    const at = [...kind.hit].flatMap((v, i) => (v === '1' ? [(Math.floor(i / 24) + 0.5) / 24 + SLANT * (((i % 24) + 0.5) / 24 - 0.5)] : []));
    spans[kind.id] = [Math.min(...at), Math.max(...at)];
  }
  return spans[kind.id];
}

const wetImages = {};
// The same painting, darker and fuller in colour, as fresh watercolour is.
function wetImage(id) {
  if (!wetImages[id]) {
    const image = IMG[KIND[id].art];
    const [c, g] = make(image.width, image.height);
    g.drawImage(image, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(image, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(image, 0, 0);
    wetImages[id] = c;
  }
  return wetImages[id];
}

// The sheet a drawing is painted on is done with.
function dry(piece) {
  free(piece._paint?.[0]);
  piece._paint = piece._key = undefined;
}

// And the wet picture too: of a drawing that is whole.
function letPaintGo(piece) {
  dry(piece);
  free(wetImages[piece.id]);
  delete wetImages[piece.id];
}

const scratch = {};
function sheet(name, w, h) {
  if (!scratch[name]) scratch[name] = make(w, h);
  const [c, g] = scratch[name];
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  return [c, g];
}

// One whose size changes from picture to picture, for a waterfall that comes nearer or is cut off by the edge of the screen while it floats:
// it is made larger in steps, and smaller only when most of it is empty. What is drawn on it lies in its corner, w by h.
function roomy(name, w, h) {
  const c = scratch[name]?.[0];
  if (c && c.width >= w && c.height >= h && c.width * c.height <= 4 * (w + 256) * (h + 256)) return sheet(name, c.width, c.height);
  const enough = (size) => Math.ceil((size * 1.15) / 128) * 128;
  return sheet(name, enough(w), enough(h));
}

// The drawing of `kind` painted up to `part`, `side` pixels for the whole picture; only its `area` is composed.
function paintInto(target, kind, part, side, time, wetness) {
  const [ax, ay, aw, ah] = kind.area;
  const w = Math.ceil(aw * side);
  const h = Math.ceil(ah * side);
  const [image, cx, cy, cw, ch] = artOf(kind);
  const put = (g, source) => g.drawImage(source, ((ax - cx) / cw) * source.width, ((ay - cy) / ch) * source.height, (aw / cw) * source.width, (ah / ch) * source.height, 0, 0, w, h);
  const unit = side / SIDE; // canvas pixels in a point
  const [first, last] = spanOf(kind);
  // The edge's height at the middle of the picture. It starts below the lowest right of the drawing, so that the fingers come in
  // first, and ends above its highest left, so that the last trough has gone by too.
  const level = (lerp(last + 0.08, first - 0.02, part) - ay) * side;
  const middle = (0.5 - ax) * side;
  const lineAt = (x) => level - SLANT * (x - middle);
  const mh = (side * MASK_H) / MASK_W;
  const top = level - (side * EDGE) / MASK_W;
  // Two copies of the noise slide against each other, so the edge creeps and never repeats.
  const slides = [(time * 0.0045 * unit) % side, side - ((time * 0.0029 * unit + side * 0.43) % side)];
  const spread = (g, mask, solid) => {
    // Sheared, so that what is laid level comes out on the slant.
    g.setTransform(1, -SLANT, 0, 1, 0, SLANT * middle);
    slides.forEach((slide, i) => {
      for (const x of [slide - side - ax * side, slide - ax * side]) g.drawImage(mask, x, top + i * 7 * unit, side, mh);
    });
    if (solid) { g.fillStyle = '#fff'; g.fillRect(0, top + mh - 1, w, Math.max(0, h + SLANT * w - top - mh + 1)); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  const drops = (g) => {
    g.fillStyle = '#fff';
    for (const drop of DROPS) {
      const life = 0.5 + 0.5 * Math.sin(time * 0.0016 + drop.beat * 7);
      const x = (drop.u - ax) * side;
      const u = (((drop.u * side - slides[0]) / side) % 1 + 1) % 1;
      const y = lineAt(x) + (waveAt(u) * side) / MASK_W - drop.far * unit;
      const r = drop.r * unit * (0.35 + 0.65 * life);
      // Two uneven blots make a splash, not a polka dot.
      g.beginPath();
      g.ellipse(x, y, r, r * 0.72, drop.beat, 0, 7);
      g.ellipse(x + Math.cos(drop.beat * 3) * r, y + Math.sin(drop.beat * 3) * r, r * 0.55, r * 0.4, drop.beat * 2, 0, 7);
      g.fill();
    }
  };

  const [maskC, mask] = sheet('mask', w, h);
  spread(mask, maskEdge, true);
  if (part > 0 && part < 1) drops(mask);
  const [bandC, band] = sheet('band', w, h);
  spread(band, maskWet, false);
  if (part > 0 && part < 1) { band.globalAlpha = 0.7; drops(band); }

  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalCompositeOperation = 'source-over';
  target.globalAlpha = 1;
  target.clearRect(0, 0, w, h);
  put(target, IMG[`${kind.art}-ink`]);
  if (part <= 0) return;
  // Damp paper just ahead of the colour.
  const [dampC, damp] = sheet('damp', w, h);
  damp.drawImage(maskC, 0, -7 * unit);
  damp.globalCompositeOperation = 'source-in';
  damp.fillStyle = '#b08a4c';
  damp.fillRect(0, 0, w, h);
  target.globalCompositeOperation = 'source-atop';
  target.globalAlpha = 0.2 * wetness;
  target.drawImage(dampC, 0, 0);
  target.globalAlpha = 1;
  target.globalCompositeOperation = 'destination-out';
  target.drawImage(maskC, 0, 0);

  const [colourC, colour] = sheet('colour', w, h);
  put(colour, image);
  colour.globalCompositeOperation = 'destination-in';
  colour.drawImage(maskC, 0, 0);
  const [wetC, wet] = sheet('wet', w, h);
  put(wet, wetImage(kind.id));
  wet.globalCompositeOperation = 'destination-in';
  wet.drawImage(bandC, 0, 0);
  colour.globalCompositeOperation = 'source-atop';
  colour.globalAlpha = wetness;
  colour.drawImage(wetC, 0, 0);
  target.globalCompositeOperation = 'source-over';
  target.drawImage(colourC, 0, 0);
}

let wet = { at: -1e9, time: 0 }; // when paint last moved, and the creep's clock

const wetnessNow = (t) => lerp(1, 0.35, clamp((t - wet.at - 300) / 1500));

// The picture of a placed piece as it stands now: [source, x, y, w, h] in shares of the square picture, and a mill's sails with how far they turned.
function lookOf(piece, t = now()) {
  const kind = KIND[piece.id];
  if (shownWhole(piece)) return kind.sails ? [...artOf(kind, '-body'), kind.sails, piece._turn || 0] : artOf(kind);
  const paint = shownPaint(piece);
  if (paint <= 0) return artOf(kind, '-ink');
  const side = Math.min(900, Math.round((SIDE * targetZoom() * dpr) / 20) * 20);
  const wetness = wetnessNow(t);
  const key = `${paint.toFixed(0)} ${side} ${wet.time.toFixed(0)} ${wetness.toFixed(2)}`;
  if (!piece._paint) piece._paint = make(1, 1);
  const [c, g] = piece._paint;
  if (piece._key !== key) {
    const w = Math.ceil(kind.area[2] * side);
    const h = Math.ceil(kind.area[3] * side);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    paintInto(g, kind, paint / kind.steps, side, wet.time, wetness);
    piece._key = key;
  }
  return [c, kind.area[0], kind.area[1], c.width / side, c.height / side];
}

// ---------------------------------------------------------------- after a walk: its colour runs in once more

// Only a look: what is kept, told and pictured goes by the true paint. from: the paint as the walk began. on: the colour is being shown
// from there. at: since when it climbs, null while the island glides to it. k: how far it has come.
let replay = null; // { key, piece, from, on, at, k, done }
const REPLAY = 2400; // ms

const climbing = (piece) => Boolean(replay?.on && !replay.done && replay.piece === piece);
const shownPaint = (piece) => (climbing(piece) ? lerp(Math.min(replay.from, piece.paint), piece.paint, replay.k) : piece.paint);
// While it climbs it is not whole yet, whatever the truth is: no smoke, no sails, nobody new at home.
const shownWhole = (piece) => !climbing(piece) && finished(piece);

// The app says which drawing the walk painted, and what paint that had before. The same said again changes nothing.
function runReplay({ order, paint }) {
  const key = `${order} ${paint}`;
  if (replay?.key === key) return;
  forgetReplay();
  const piece = S.pieces.find((p) => p.order === order);
  if (shown !== 'own' || !ground || !piece || !(paint >= 0 && paint < KIND[piece.id].steps)) return;
  const { id } = piece;
  party = null;
  stamps = stamps.filter((s) => s.piece !== piece);
  const one = replay = { key, piece, from: paint, on: false, at: null, k: 0, done: false };
  if (quiet.matches) { endReplay(now()); return; } // the end is there at once
  // The pictures of a whole drawing may have been let go: they are had back first, or it is left out.
  const late = new Promise((done, failed) => setTimeout(failed, 1500));
  const pictures = Promise.all([KIND[id].art, `${KIND[id].art}-ink`].map((name) => IMG[name].decode()));
  Promise.race([pictures, late]).then(() => {
    if (replay !== one || one.done) return;
    wetImage(id);
    one.on = true;
    piece._turn = piece._wind = 0; // its sails start from where the painting has them
    wake();
  }, () => { if (replay === one) one.done = true; });
}

// At once: the paint is seen as it is.
function stopReplay() {
  if (!replay || replay.done) return;
  replay.done = true;
  if (finished(replay.piece)) letPaintGo(replay.piece);
}

function forgetReplay() {
  stopReplay();
  replay = null;
}

// It has arrived: a drawing that is whole has its stamp once more.
function endReplay(t) {
  stopReplay();
  const { piece } = replay;
  if (finished(piece)) celebrate(piece, piece.who || [], t);
}

// The colour climbs to what is true by now, slow at both ends, with the wet edge of a walk.
function moveReplay(t) {
  if (!replay?.on || replay.done) return;
  if (replay.at === null) {
    if (glide) return;
    replay.at = t;
  }
  replay.k = ease(clamp((t - replay.at) / REPLAY));
  wet.at = t;
  if (t - replay.at >= REPLAY) endReplay(t);
}

// ---------------------------------------------------------------- walking and painting

let walking = false;
let walk = 0; // 0 standing, 1 in full stride
let stand = 0; // 0 floating with its boots pulled in, 1 on its feet
const DOWN = 0.6; // from here on the boots are on the ground, and the island comes down on its legs
let restAt = 0; // when it may pull them in again
let stride = 0; // phase of the walk
let drift = { clouds: 0, bank: 0 };
let greeted = 0; // 1: the sun, or the moon, has come out once the game's name was gone
let stamps = []; // painted just now: { piece, at, fresh: who moved in }
let puffs = []; // dust: { x, y, at, small: from under somebody small }
let pour = null; // steps of the bank on their way into the drawings: { rate: steps a second }
let pourFrom = 0; // they wait for a new drawing to have landed
let savedAt = 0;

// A drawing is painted: everybody stops, the camera comes close, and goes back when it has been admired. { piece, at }
let party = null;
const PARTY = { near: 600, stay: 2000, far: 600 };

function celebrate(piece, newcomers, t) {
  meeting = null;
  party = { piece, at: t };
  stamps.push({ piece, at: t, fresh: newcomers });
  const at = worldOf(piece);
  puffs.push({ x: at.x, y: at.y, at: t + 190 }); // when the stamp comes down
  setTimeout(() => { Phone.feel('success'); if (!Phone.away) Sound.play('done'); }, 190);
  if (!quiet.matches) frameIsland(framed, false, PARTY.near);
}

function endParty(cut = false) {
  const { piece } = party;
  party = null;
  frameIsland(framed, false, cut ? 350 : PARTY.far);
  lookOut();
  Voyage.look();
  if (cut || alone || shown === 'big') return;
  if (tellGroups(1900)) { save(); return; }
  // Who has seen this much may learn one thing more.
  const { hints } = S;
  const own = S.pieces.filter((p) => p.order >= 3 && finished(p)).length;
  if (own >= 2 && !hints.moved && !hints.move) {
    hints.move = 1;
    say('Garde appuyé pour déplacer ou ranger', 3400, () => ({ x: middleOf(piece), y: topOf(piece) }), 1900);
  } else if (!drawings().length && !freePlaces(S.pieces).length && !hints.all) {
    hints.all = 1;
    say('Tout est peint. Belle balade !', 5000, () => { const at = toScreen(fish); return { x: at.x, y: at.y - 30 * cam.z }; }, 1900);
  }
  save();
}

// Gives steps to the oldest drawing; returns what it did not take.
function paint(steps, t) {
  const [piece] = drawings();
  if (!piece) return steps;
  const take = Math.min(steps, KIND[piece.id].steps - piece.paint);
  piece.paint += take;
  wet.at = t;
  if (finished(piece)) {
    piece.paint = KIND[piece.id].steps;
    const known = piece.who || [];
    moveIn(piece);
    // While its colour runs in again, all this comes at the end of that.
    if (replay?.piece !== piece || replay.done) {
      letPaintGo(piece);
      celebrate(piece, piece.who.filter((name) => !known.includes(name)), t);
    }
    save();
  }
  return steps - take;
}

// All steps go into the bank first. From there the finger's pour at once; those of the phone when nothing else goes on, within two to five
// seconds, however many they are.
function walkOn(t, dt) {
  const fingers = walking && !party;
  if (fingers) {
    const steps = PACE * dt;
    S.walked += steps;
    S.bank += steps;
    today().finger += steps;
    if (t - savedAt > 1000) { savedAt = t; save(); }
  }
  const waiting = drawings();
  if (walking || S.bank < 1 || t < pourFrom || !waiting.length || crossing || drag || flights.length || landing || party || greeted < 1) pour = null;
  else if (!pour && !glide && !meeting && !roam) {
    const all = Math.min(S.bank, owing());
    pour = { rate: all / clamp(all / 1500, 2, 4.5) };
  }
  const rate = fingers ? Math.max(PACE, S.bank * 3) : pour ? pour.rate * (quiet.matches || alone ? 1 : walk) : 0;
  if (rate) {
    const take = Math.min(S.bank, rate * dt);
    S.bank += paint(take, t) - take;
    if (pour && (S.bank < 1 || party || !drawings().length)) {
      pour = null;
      if (!party) S.bank = paint(S.bank, t); // the last part of a step too
      S.bank = Math.round(S.bank);
      save();
    }
  }
  // First the boots come down on the clouds, then it walks; after a little rest it floats again. Not while something is carried: the view may
  // not move under the finger.
  const strides = fingers || Boolean(pour) || strolls();
  if (strides) restAt = t + 1300;
  if (party) restAt = 0;
  const up = !quiet.matches && (!alone || strolls()) && (strides || walk > 0 || t < restAt || (stands && Boolean(drag))); // alone it needs no boots, but on a walk
  if (up !== stands) { stands = up; if (!party) frameIsland(framed); }
  const high = stand - 0; // « - 0 »: see elsewhere() in portrait.js
  stand = clamp(stand + (up ? dt / 0.5 : -dt / 0.7));
  if (high < DOWN && stand >= DOWN) landed.fill(t);
  walk = clamp(walk + (strides && stand > 0.75 ? dt : -dt) / 0.35);
  if (walk > 0) {
    const before = stride - 0;
    stride = (stride + dt / 1.1) % 1;
    // A foot comes down at each half of the stride: the cloud wells up round it.
    if (walk > 0.5 && Math.floor(stride * 2) !== Math.floor(before * 2)) { landed[stride < 0.5 ? 0 : 1] = t; if (strolls()) Sound.play('step'); }
    drift.clouds += 22 * walk * dt;
    drift.bank += 2 * strideLength() * (dt / 1.1) * walk;
  }
  if (t - wet.at < 120) wet.time += dt * 1000;
}

// ---------------------------------------------------------------- sky, clouds, boots

let bankCanvas = null;
let lipCanvas = null; // the bank in front of the boots

const BANK = [224, 216, 209];

// Tiles of the painted clouds for the boots to stand on: one lies behind them, the other, flatter, is the ground under their soles and goes
// on down to the end of the screen.
function buildBank() {
  free(bankCanvas, lipCanvas);
  const art = IMG.cloudbank;
  // Below the painting all is one colour, and it melts into that.
  const melt = (g, w, end) => {
    const fade = g.createLinearGradient(0, end - 50, 0, end - 8);
    fade.addColorStop(0, `rgba(${BANK},0)`);
    fade.addColorStop(1, `rgb(${BANK})`);
    g.fillStyle = fade;
    g.fillRect(0, end - 50, w, 400);
  };
  const tile = Math.ceil(width * 1.25);
  const [c, g] = make(tile * dpr, 260 * dpr);
  g.scale(dpr, dpr);
  const h = (tile * art.height) / art.width;
  g.drawImage(art, 0, 0, tile, h);
  melt(g, tile, h);
  bankCanvas = c;

  // In front, no larger on a wide screen, pressed flatter and laid three times: no deep hollow between two puffs.
  const near = Math.min(tile, 500);
  const high = (near * art.height) / art.width;
  const [flat, f] = make(near * dpr, high * 0.7 * dpr);
  f.scale(dpr, dpr);
  f.drawImage(art, 0, 0, near, high * 0.7);
  const end = f.createLinearGradient(0, high * 0.42, 0, high * 0.68);
  end.addColorStop(0, 'rgba(0,0,0,0)');
  end.addColorStop(1, '#000');
  f.globalCompositeOperation = 'destination-out'; // its lower end melts away
  f.fillStyle = end;
  f.fillRect(0, high * 0.42, near, high);
  const [lip, l] = make(near * dpr, 260 * dpr);
  l.scale(dpr, dpr);
  l.drawImage(art, 0, 60, near, high); // behind the three, in its own shape
  for (const [from, y] of [[0.72, 4], [0.1, 3], [0, 0]]) {
    for (const x of [from * near - near, from * near]) l.drawImage(flat, x, y, near, high * 0.7);
  }
  free(flat);
  melt(l, near, 60 + high);
  lipCanvas = lip;
}

const bankTop = () => cardsTop() - 68;

// Small boots (a phone held sideways) stand on lower clouds.
const sink = () => clamp((W * cam.z * 0.32) / 60, 0.4, 1);

function drawBank(front) {
  const bank = front ? lipCanvas : bankCanvas;
  const w = bank.width / dpr;
  const flat = front ? sink() : 1;
  const y = front ? footing() - 25 * flat : bankTop(); // in front, the puffs' edge runs about 14 points above the soles: they stand on it
  const full = bank.height / dpr;
  const left = ((drift.bank * (front ? 1.12 : 1) + (front ? w / 2 : 0)) % w) - w;
  const lay = (top, high) => { for (let x = left; x < width; x += w) ctx.drawImage(bank, x, top, w + 0.5, high); };
  lay(y, full * flat);
  if (front) lay(footing() + 5, full); // before the soles it goes on in round puffs
  // Under the hand the clouds go on to the end of the screen.
  ctx.fillStyle = `rgb(${BANK})`;
  ctx.fillRect(0, (front ? footing() + 5 : y) + full - 1, width, height);
}

const strideLength = () => 0.34 * W * cam.z;

let puffArt = null;
// One soft puff of dust, w wide, without a line.
function drawPuff(x, y, w) {
  if (!puffArt) {
    const [c, g] = make(128, 96);
    for (const [x, y, r] of [[36, 60, 32], [66, 44, 40], [66, 64, 30], [96, 62, 28]]) {
      const soft = g.createRadialGradient(x, y, r * 0.6, x, y, r);
      soft.addColorStop(0, 'rgba(255,249,235,1)');
      soft.addColorStop(1, 'rgba(255,249,235,0)');
      g.fillStyle = soft;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    puffArt = c;
  }
  ctx.drawImage(puffArt, x - w / 2, y - w * 0.375, w, w * 0.75);
}

const landed = [-1e9, -1e9]; // when each boot last came down

function drawTreads(t, two) {
  two.forEach(({ foot, bootW, lift }, n) => {
    const image = IMG[`cloud-${n + 1}`];
    const wisp = (x, y, w, alpha) => {
      const h = (w * image.height) / image.width;
      ctx.globalAlpha = stand * alpha;
      ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
    };
    const k = clamp((t - landed[n]) / 650);
    const out = 1 - (1 - k) ** 2;
    // A little cloud lies over the edge of the sole; two smaller ones roll away to both sides as the boot comes down.
    wisp(foot.x, soles + 4, bootW * (1.2 + 0.25 * Math.sin(Math.PI * k)), clamp(1 - lift / 8));
    if (k < 1) for (const side of [-1, 1]) wisp(foot.x + side * bootW * (0.4 + 0.45 * out), soles - 6 * out, bootW * (0.45 + 0.35 * out), Math.min(1, k * 8) * (1 - k));
  });
  ctx.globalAlpha = 1;
}

const footing = () => (strolls() ? alone.bottom - 6 : handTop() - 16); // where the soles stand
let soles = 0; // the same, but it glides from one to the other while it stands: a walk is put away, or the game is entered in the midst of one
let legged = false; // it came to stand alone: its legs are there though the rest of the game is not

// How the island hangs in the air: it floats slowly up and down, stands up on its legs to walk, and bobs with every step.
let hang = 0; // how far down it comes to stand on them; follows its rock, which grows and shrinks in jumps
function settle(dt) {
  soles = stand > 0 ? lerp(footing(), soles, Math.exp(-dt * 8)) : footing();
  if (strolls()) legged = true; else if (!stand) legged = false;
  if (party) return; // the camera comes close, and it sits down again meanwhile
  // Land that only reaches for what is carried does not count: it would lift the island from under the finger, and with it itself.
  const { tip } = (drag ? landOf(S.pieces) : ground.form).bounds;
  const goal = clamp(soles - legRoom() - (tip * U * cam.z + cam.y), -64, 90);
  hang = stand > 0 ? lerp(goal, hang, Math.exp(-dt * 7)) : goal;
}
function sway(t) {
  if (quiet.matches) return { x: 0, y: 0 };
  const step = Math.abs(Math.sin(stride * 2 * Math.PI));
  // In the app it comes over its own picture, which hangs still: it begins to float when that is gone.
  const air = (1 - stand) * (Phone.shell ? clamp((t - seenSince - 500) / 3000) : 1);
  return { x: Math.sin(t / 2600) * 1.6 * air, y: Math.sin(t / 1500) * 3.5 * air + hang * ease(stand) - 5 * walk * step };
}

function legs() {
  const { form } = ground;
  const z = cam.z;
  const { left, right } = form.bounds;
  const middle = (left + right) / 2;
  const islandWidth = (right - left) * U * z;
  const bootW = clamp(W * z * 0.38, Math.min(56, islandWidth * 0.19), 80);
  const out = clamp(stand / DOWN) ** 2; // they fall faster and faster
  return [-1, 1].map((side, i) => {
    // The hip sits deep in the rock over its whole width, so the leg comes out from behind it.
    // Both stand a little to the left, clear of the button that makes them walk.
    // Where the island has come apart there may be only sky: then under the nearest rock.
    const rockAt = (x) => Math.min(...[-0.16, -0.08, 0, 0.08, 0.16].map((d) => form.under(x + d)));
    const wanted = middle - 0.08 + side * Math.min(0.5, (right - left) * 0.18);
    let px = wanted;
    for (let far = 0.1; rockAt(px) < -1e8 && far < right - left; far += 0.1) px = [wanted + side * far, wanted - side * far].find((x) => rockAt(x) > -1e8) ?? wanted;
    const hip = toScreen({ x: px * U, y: (rockAt(px) - 0.3) * U });
    const phase = (stride + i * 0.5) % 1;
    const swing = phase < 0.5 ? 0 : (phase - 0.5) * 2;
    // Walking to the left: the foot on the ground slides back to the right, the other swings forward.
    const step = phase < 0.5 ? lerp(-0.5, 0.5, phase * 2) : lerp(0.5, -0.5, ease(swing));
    const lift = Math.sin(swing * Math.PI) * 0.2 * W * z * walk;
    const foot = { x: hip.x + side * 6 * z + step * strideLength() * walk, y: lerp(hip.y - bootW * 0.75, soles, out) - lift }; // pulled in, the boots are behind the rock
    const turn = Math.sin(swing * Math.PI) * walk * (swing < 0.5 ? -0.45 : 0.15);
    return { hip, rock: 0.3 * U * z + 2, foot, turn, bootW, side, lift };
  });
}

const drawLeg = (leg) => Legs.draw(ctx, { ...leg, z: cam.z, bend: leg.side * (18 - 10 * walk) * cam.z - leg.lift * 0.9 });

// Crumbs of land float along below the rock, but not in a fall, nor between its legs. One without room stays away: it would peep out of the
// clouds, or, alone, reach into what the app lays below the island.
function drawLoose(t) {
  const to = glide ? glide.to : cam;
  for (const crumb of ground.loose) {
    const { item, x, y, scale, flip, beat } = crumb;
    const fits = !(alone?.low < (y + (1 - item.anchor[1]) * item.h * scale) * U * to.z + to.y + 3);
    if (crumb.fits !== fits) { crumb.since = crumb.fits === undefined ? -1e9 : t; crumb.fits = fits; }
    const comes = clamp((t - crumb.since) / 300);
    const at = toScreen({ x: x * U, y: y * U });
    const above = clamp((footing() - 30 - at.y) / 20);
    ctx.globalAlpha = (fits ? comes : 1 - comes) * above * (1 - Math.max(clamp(stand * 3), ...[...streams.values()].map(({ now: fall, flow }) => (fall && Math.abs(fall.x - x) < 0.4 ? flow : 0))));
    Land.put(ctx, item, at.x, at.y + 2.6 * Math.sin(t / 900 + beat * 40), U * cam.z * scale, { flip });
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the island

let drag = null; // { kind: 'card'|'piece', id, piece, stored: from the shelf, over: a piece above the cards, finger, pos, target, moved: true once it is on its way, ... }
let flights = []; // on their way back to a card or a place: { piece or id, card: that lies there again, stored, from, to: () => where, at, speed: the finger's, points a second }
let landing = null; // { piece, from, at }
let spots = null; // the places for what is carried: { cells, upgrades, at, gone: when they leave, missed: when it was let go beside them }
let hand = { scroll: 0, speed: 0, back: null }; // the cards: points, points a second; back: on a spring to where they belong

const inkOf = (id) => artOf(KIND[id], '-ink');

// A picture whose lawn middle is at (x, y) on screen, `zoom` as the camera's.
function drawPiece(g, [image, ax, ay, aw, ah, ...sails], x, y, zoom) {
  const side = SIDE * zoom;
  g.drawImage(image, x + (ax - 0.5) * side, y + (ay - MID) * side, aw * side, ah * side);
  if (sails.length) drawSails(g, sails, x, y, side);
}

function drawSails(g, [[u, v, size, angle], turned], x, y, side) {
  g.save();
  g.translate(x + (u - 0.5) * side, y + (v - MID) * side);
  g.transform(0.7071, 0.3536, 0, 0.866, 0, 0); // the plane of the wall that looks to the lower left
  g.rotate(angle - turned);
  g.drawImage(IMG.sails, (-size / 2) * side, (-size / 2) * side, size * side, size * side);
  g.restore();
}

// The place a piece shows in: held over it, the other one makes it look at once as if they had changed places.
const changing = (piece) => drag?.kind === 'piece' && drag.piece !== piece && drag.target && same(piece, drag.target);
const shownAt = (piece) => (changing(piece) ? drag.piece : piece);

// Where a placed piece is drawn: on its place, with its landing bounce, or a little jump when it has been painted or touched.
function standing(piece, t) {
  const at = toScreen(worldOf(shownAt(piece)));
  if (landing?.piece === piece) {
    const k = clamp((t - landing.at) / 220);
    const fall = 1 - Math.min(1, k / 0.6) ** 2;
    const bounce = k > 0.6 ? -Math.sin(((k - 0.6) / 0.4) * Math.PI) * 6 : 0;
    return { x: lerp(at.x, landing.from.x, fall), y: lerp(at.y, landing.from.y, fall) + bounce };
  }
  if (quiet.matches) return at;
  const jump = (since = -1e9, ms, high) => { const k = (t - since) / ms; return k > 0 && k < 1 ? Math.sin(k * Math.PI) * high : 0; };
  return { x: at.x, y: at.y - jump(stamps.find((stamp) => stamp.piece === piece)?.at, 380, 9) - jump(piece._poke, 260, 6) - 4 * ease(piece._held || 0) };
}

let blotArt = null;
// The shadow of something on the grass, darkest right under it, a little to the lower right, away from the light.
function blot(x, y, r, dark = 1) {
  if (!blotArt) {
    const [c, g] = make(96, 96);
    const soft = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    soft.addColorStop(0, 'rgba(44,38,16,0.62)');
    soft.addColorStop(0.42, 'rgba(48,42,18,0.4)');
    soft.addColorStop(1, 'rgba(52,46,20,0)');
    g.fillStyle = soft;
    g.fillRect(0, 0, 96, 96);
    blotArt = c;
  }
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * dark;
  ctx.drawImage(blotArt, x - r * 0.86, y - r * 0.36, r * 2, r * 0.76);
  ctx.globalAlpha = alpha;
}

// Flowers along the shore; the wind goes through them.
function drawWild({ x, y, item, flip, scale }, t) {
  const at = toScreen(worldOf({ x, y }));
  Land.put(ctx, item, at.x, at.y, U * cam.z * scale, { flip, bow: 0.05 * Math.sin(t / 800 - x * 1.7 + y) });
}

// Who moved in. They breathe, now and then they do what they like best (the two musicians never stop), and they hop when they arrive.
const TICK = 130; // ms a drawn picture shows
function drawPerson(g, name, x, y, zoom, t, { beat = 0, since = Infinity, flip = false, poke = -1e9, up = 0, tilt = 0, turn = 1, walks } = {}) { // walks: true or false for who is out, on the way or not
  const person = window.ISLE_ASSETS[window.PEOPLE[name].isle]?.people[name] ?? window.ASSETS.people[name];
  if (!person) return;
  const { high, plays } = window.PEOPLE[name];
  const { frames, width: w, height: h, foot, tall } = person;
  const round = plays ? 0 : 2600 + ((beat * 1370) % 3400); // rest between two turns
  const now8 = walks && !plays ? 0 : Math.floor((t - poke < frames * TICK ? t - poke : (t + beat * 977) % (frames * TICK + round)) / TICK); // at once when their home is touched
  const k = (high * zoom) / tall;
  const breath = plays ? 0 : Math.sin(t / 430 + beat);
  const come = since < 700 ? since / 700 : 1;
  const hop = come < 1 ? Math.abs(Math.sin(come * Math.PI * 2)) * 20 * (1 - come * 0.6) * zoom : up * zoom;
  if (g === ctx) blot(x, y, high * 0.46 * zoom * come, 1 - 0.6 * Math.min(1, hop / (14 * zoom)));
  g.save();
  g.translate(x, y - hop);
  if (tilt) g.rotate(tilt);
  g.scale((flip ? -k : k) * turn * (1 - 0.01 * breath) * Math.min(1, come * 3), k * (1 + 0.016 * breath) * Math.min(1, come * 3));
  g.drawImage(IMG[name], (now8 < frames ? now8 : 0) * w, 0, w, h, -w * foot[0], -h * foot[1], w, h);
  g.restore();
  // A tuft before the feet: they stand in the grass, not on a picture of it.
  const tufts = landArt.tufts;
  if (g === ctx && come === 1 && walks === undefined) Land.put(g, tufts[Math.floor(beat * 3.7 + 1) % tufts.length], x + high * 0.1 * zoom, y + 2.6 * zoom, U * zoom * 0.5, { flip: !flip });
}

// How much of someone who stands at (u, v) of a piece is behind the pieces in front of it, 0 to 1.
function hiddenAt(piece, u, v, high) {
  const at = worldOf(piece);
  const before = S.pieces.filter((p) => byDepth(p, piece) > 0 && !lifted(p));
  let [all, behind] = [0, 0];
  for (const dx of [-0.28, -0.1, 0.1, 0.28]) {
    for (let up = 0.08; up < 1; up += 0.17) {
      const w = { x: at.x + (u - 0.5) * SIDE + dx * high, y: at.y + (v - MID) * SIDE - up * high };
      all += 1;
      if (before.some((p) => covers(p, w))) behind += 1;
    }
  }
  return behind / all;
}

// Who has a second place to stand goes there when a house hides the first one, and comes back. piece._aside: 0 at the first, 1 at the second.
let folkFor = '';
function moveFolk(dt) {
  const key = S.pieces.map((p) => `${p.id} ${keyOf(p)} ${lifted(p)}`).join();
  const changed = key !== folkFor;
  folkFor = key;
  let going = false;
  for (const piece of S.pieces) {
    const [name, u, v, , aside] = KIND[piece.id].who?.[0] || [];
    if (!aside) continue;
    const { high } = window.PEOPLE[name];
    if (changed) { const hidden = hiddenAt(piece, u, v, high); piece._goal = +(hidden > 0.3 && hiddenAt(piece, ...aside, high) < hidden - 0.2); }
    piece._aside ??= piece._goal;
    if (piece._aside === piece._goal) continue;
    piece._aside = quiet.matches ? piece._goal : clamp(piece._aside + (piece._goal ? dt : -dt) / 0.7);
    going = true;
  }
  return going;
}

// Where someone who lives in a piece stands, from the middle of its lawn, in points at zoom 1: at home, or wherever they are now.
function feetOf(piece, name) {
  const out = outingOf(piece, name);
  if (!out) return homeFeet(piece, name);
  const at = worldOf(piece);
  return { x: out.x - at.x, y: out.y - at.y };
}
function homeFeet(piece, name) {
  const [, u, v, , aside] = KIND[piece.id].who?.[piece.who?.indexOf(name)] || [];
  if (u === undefined) return null;
  const k = aside ? piece._aside || 0 : 0;
  return { x: (lerp(u, aside?.[0] ?? u, k) - 0.5) * SIDE, y: (lerp(v, aside?.[1] ?? v, k) - MID) * SIDE };
}

// ---------------------------------------------------------------- someone, close by

// The camera comes close to what is touched: a drawing, or someone who lives there and now and then says something. It goes back after a while, or at
// a touch elsewhere.
let meeting = null; // { piece, name: undefined for the drawing itself, says: '' for nothing, at, ms: how long, left: the camera goes back and the paper fades }
const spoken = {}; // how many things each has said since the page was opened
let spoke = false; // whoever was touched last said something

// One touch in four: always the first time of all, and never twice in a row.
function talks() {
  spoke = !S.hints.meet || (!spoke && Math.random() < 1 / 3);
  return spoke;
}

function meet(piece, name) {
  const { day, evening } = window.TALK[name] || {};
  if (!finished(piece) || climbing(piece) || (name && !(day && feetOf(piece, name)))) { leaveFolk(); return; }
  const list = !day ? [] : dusk > 0.5 ? [evening, ...day] : day;
  const first = dusk > 0.5 ? 0 : Number(Clock.day().slice(-2)); // not the same one every morning
  const says = name && talks() ? list[(first + (spoken[name] = (spoken[name] ?? -1) + 1)) % list.length] : '';
  const near = meeting && !meeting.left && meeting.piece === piece && meeting.name === name;
  meeting = { piece, name, says, at: now(), ms: Math.max(says ? 3000 + 45 * says.length : 4000, upgradeOf(piece.id) && shown === 'own' ? 6500 : 0), near };
  hush();
  if (says && !S.hints.meet) { S.hints.meet = 1; save(); }
  if (!near && !(stand > 0)) frameIsland(framed, false, 700);
  wake();
}

function leaveFolk() {
  if (!meeting || meeting.left) return;
  meeting.left = true;
  meeting.ms = Math.min(meeting.ms, now() - meeting.at + 200);
  frameIsland(framed, false, 600);
}

// Each has a time of their own for what they do.
const beatOf = (piece, name) => ({ beat: piece.x * 2.3 + piece.y * 3.1 + piece.who.indexOf(name) * 1.7 });

// They wait beside a house that is being made larger, and ride along when theirs is carried.
function drawResidents(g, piece, t, at, zoom) {
  const kind = KIND[piece.id];
  if (!piece.who) return;
  const side = SIDE * zoom;
  const stamp = stamps.find((s) => s.piece === piece);
  // While the colour runs in again only those are there who were there before: beside a house that grows.
  const there = climbing(piece) ? piece.who.slice(0, KIND[kind.on]?.who?.length || 0) : piece.who;
  const hail = Math.max(-1e9, ...outings.filter((one) => one.to === piece).map((one) => one.hail)); // somebody has come to see them
  there.forEach((name, i) => {
    if (isOut(piece, name)) return;
    let [, u, v, flip, aside] = kind.who[i] || [];
    let up = 0;
    if (aside && piece._aside) {
      const k = piece._aside;
      const on = piece._goal ? aside[0] > u : aside[0] < u; // it looks where it goes
      [u, v, flip] = [lerp(u, aside[0], k), lerp(v, aside[1], k), k < 1 ? on : aside[2]];
      up = 6 * Math.abs(Math.sin(k * 3 * Math.PI)); // in three hops
    }
    const since = stamp ? t - stamp.at - 420 - i * 160 : Infinity;
    const back = t - (cameBack.get(name) ?? -1e9);
    if (u && since > 0) drawPerson(g, name, at.x + (u - 0.5) * side, at.y + (v - MID) * side, zoom, t, { ...beatOf(piece, name), since: stamp?.fresh.includes(name) ? since : back < 700 ? back : Infinity, flip, poke: Math.max(piece._poke ?? -1e9, name === hostsOf(piece)[0] ? hail : -1e9) });
  });
}

const lifted = (piece) => (drag?.kind === 'piece' && drag.piece === piece) || flights.some((flight) => flight.piece === piece);
// Under the Maison card: the bigger house is about to take its place.
const growingOver = (piece) => drag?.kind === 'card' && drag.upgrades.includes(piece) && drag.target && same(piece, drag.target);

const diamond = ({ x, y }, size) => path(ctx, [[x, y - (W / 4) * size], [x + (W / 2) * size, y], [x, y + (W / 4) * size], [x - (W / 2) * size, y]]);

// The free places while something is carried: pieces of land that are only drawn so far, on the same paper as a house nobody has painted yet.
const freeNow = () => (spots ? spots.cells.filter((cell) => !pieceAt(cell) && !(drag?.target && same(cell, drag.target))).map(({ x, y }) => ({ x, y, free: true })) : []);
const SHEET = 0.84; // how large they are, against a place

// The paper lies under the grass of the island: each is made once with that cut away, and again when the land has come to rest or the screen
// has turned.
let papers = { form: null, res: 0, at: new Map(), used: 0 };
function newPapers(form = null, res = 0) {
  free(...papers.at.values());
  papers = { form, res, at: new Map(), used: last };
}
function paperOf(cell) {
  papers.used = last;
  const sharp = targetZoom() * dpr;
  if (!papers.form || (!landMoving && (papers.form !== ground.form || Math.abs(papers.res / sharp - 1) > 0.01))) newPapers(ground.form, sharp);
  const { res } = papers;
  const key = keyOf(cell);
  if (!papers.at.has(key)) {
    const side = SIDE * SHEET;
    const [c, g] = make(side * res, side * res);
    const to = worldOf(cell);
    g.setTransform(res, 0, 0, res, 0, 0);
    drawPiece(g, artOf(PLACE, '-ink'), side / 2, MID * side, SHEET);
    g.globalCompositeOperation = 'destination-out';
    Land.cover(g, papers.form, { U, ox: side / 2 - to.x, oy: MID * side - to.y, left: (to.x - side / 2) / U, right: (to.x + side / 2) / U });
    papers.at.set(key, c);
  }
  return papers.at.get(key);
}

// Where the island goes on in front of one, that land hides its rock: this part is drawn behind the land, whole, and the top once more over it.
const hidden = (cell) => around(cell).some((c) => c.x + c.y > cell.x + cell.y && pieceAt(c));
function drawPlace(cell, t, behind = false) {
  if (behind && !hidden(cell)) return;
  const at = toScreen(worldOf(cell));
  const come = clamp((t - spots.at) / 250);
  const go = clamp((t - spots.gone) / 180);
  const missed = clamp((t - spots.missed) / 560); // twice they say: here
  const zoom = cam.z * SHEET * (0.86 + 0.14 * back(come) + 0.014 * Math.sin(t / 300) + 0.07 * Math.abs(Math.sin(missed * 2 * Math.PI))) * (1 - 0.1 * go); // they breathe
  ctx.save();
  if (!behind && hidden(cell)) { diamond(at, cam.z); ctx.clip(); }
  ctx.globalAlpha = come * (1 - go);
  drawPiece(ctx, behind ? artOf(PLACE, '-ink') : [paperOf(cell), 0, 0, 1, 1], at.x, at.y, zoom);
  ctx.restore();
}

const spotsShow = (t) => clamp((t - spots.at) / 120) * (1 - clamp((t - spots.gone) / 120));

// Under the piece that would change places with the one in the hand, or grow, now that this hangs over it.
function drawTarget(t) {
  if (!drag?.target || !pieceAt(drag.target)) return;
  ctx.globalAlpha = spotsShow(t);
  diamond(toScreen(worldOf(drag.target)), cam.z * 1.03);
  ctx.fillStyle = 'rgba(255,236,160,0.5)';
  ctx.fill();
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -t / 45;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#fffdf2';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

// A white rim round every painted house that the Maison card can make larger, as if it were cut out of paper.
const RIM = 3.4; // points
const rims = new Map(); // the picture's name and its size -> a white shape of it, a little larger
function drawRim(piece, at, t) {
  const { art } = KIND[piece.id];
  const res = targetZoom() * dpr;
  const [side, far] = [SIDE * res, RIM * dpr];
  const key = `${art} ${Math.round(side)}`;
  if (!rims.has(key)) {
    const [c, g] = make(side + 2 * far, side + 2 * far);
    const [image, x, y, w, h] = artOf(KIND[piece.id]);
    for (let i = 0; i < 12; i += 1) g.drawImage(image, far + far * Math.cos((i / 6) * Math.PI) + x * side, far + far * Math.sin((i / 6) * Math.PI) + y * side, w * side, h * side);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fffdf2';
    g.fillRect(0, 0, c.width, c.height);
    rims.set(key, c);
  }
  const wide = SIDE * cam.z + 2 * RIM;
  ctx.globalAlpha = spotsShow(t) * (0.9 + 0.1 * Math.sin(t / 260));
  ctx.drawImage(rims.get(key), at.x - wide / 2, at.y - MID * SIDE * cam.z - RIM, wide, wide);
  ctx.globalAlpha = 1;
}

const smokes = (piece) => KIND[piece.id].chimney && shownWhole(piece) && !lifted(piece) && !growingOver(piece);

// The smoke leans a little to the right as it rises, and needs some sky above it.
function inSmoke(piece, w) {
  if (!smokes(piece)) return false;
  const [at, [u, v]] = [worldOf(piece), KIND[piece.id].chimney];
  const [right, up] = [w.x - at.x - (u - 0.5) * SIDE, at.y + (v - MID) * SIDE - w.y];
  return right > -6 && right < 18 && up > 0 && up < 60;
}

function drawSmoke(piece, t) {
  if (!smokes(piece)) return;
  const kind = KIND[piece.id];
  const at = standing(piece, t);
  const side = SIDE * cam.z;
  Air.smoke(ctx, { x: at.x + (kind.chimney[0] - 0.5) * side, y: at.y + (kind.chimney[1] - MID) * side, z: cam.z, t, seed: piece.x * 0.45 + piece.y * 0.83, dusk });
}

// Bream himself: a small fish with a brush for a tail, who swims in the air. While you walk he paints with it along the wet edge of the
// drawing; when you rest he waits beside it; with nothing to paint he drifts over his pond.
const fish = { x: 0, y: 0, face: 1, away: true }; // world points; face: 1 looks left, -1 right
const FISH = { long: 66, high: 52 }; // points from nose to brush
const BRUSH = [0.05, 0.22, 0.69, 0.86, 0.75, 0.24, 0.18, 0.05]; // how far down its tip is in each picture of him painting, in shares of the height

// Where the wet edge of a drawing crosses the thing: across the picture from `from` to `to`, at the height v(u); all in shares of the picture.
function wetEdge({ id, paint }) {
  const kind = KIND[id];
  const [bx, by, bw, bh] = kind.box;
  const [first, last] = spanOf(kind);
  const level = lerp(last + 0.08, first - 0.02, paint / kind.steps);
  const across = (v) => clamp(0.5 + (level - v) / SLANT, bx + 0.05, bx + bw - 0.05);
  return { from: across(by + bh), to: across(by), v: (u) => clamp(level - SLANT * (u - 0.5), by, by + bh) - 0.012 };
}

function fishGoal(t) {
  const drawing = drawings().find((p) => !lifted(p));
  if (!drawing) {
    const home = S.pieces.find((p) => p.id === 'pond' && !lifted(p)) || S.pieces.find((p) => !lifted(p)) || S.pieces[0];
    const at = worldOf(home);
    return { x: at.x + 16 + 9 * Math.sin(t / 2300), y: at.y - 25 + 3 * Math.sin(t / 900), ground: at.y + 1 };
  }
  const kind = KIND[drawing.id];
  const at = worldOf(drawing);
  const [bx, by, bw, bh] = kind.box;
  if (!(walking || t - wet.at < 250) || (landing && landing.piece === drawing)) {
    // Beside it, where he hides nobody and is not half out of the picture. There he stays as long as it is free.
    const inner = at.x > 0 ? -1 : 1;
    const spots = [inner, -inner].flatMap((look) => [0.42, 0.86].map((down) => ({ look, x: at.x + ((look > 0 ? bx + bw : bx) - 0.5) * SIDE + look * 20, y: at.y + (by + bh * down - MID) * SIDE })));
    const folk = folkAt().map(([px, py]) => [px * U, (py / 2) * U - 14]);
    const good = ({ x, y }, room = 0) => (roam || glide?.back || Math.abs(toScreen({ x, y }).x - width / 2) < width / 2 + room - 36 * cam.z) && !folk.some(([a, b]) => Math.abs(a - x) < 40 && Math.abs(b - y) < 38);
    if (fish.at?.piece !== drawing || !good(spots[fish.at.spot], 8)) fish.at = { piece: drawing, spot: Math.max(0, spots.findIndex((one) => good(one))) };
    const spot = spots[fish.at.spot];
    return { ...spot, y: spot.y + 4 * Math.sin(t / 700), ground: at.y + 6 };
  }
  // The tip of the brush goes to and fro along the wet edge, at the end where his body is, so that he hides little of what he paints. He
  // gives way by half to every stroke, so the brush stays near the edge.
  const edge = wetEdge(drawing);
  const { left, right } = ground.form.bounds;
  const look = at.x < ((left + right) / 2) * U - 1 ? -1 : 1; // his body on the side where the island goes on
  const u = lerp(edge.from, edge.to, 0.5 - look * 0.26 + 0.2 * Math.sin(t / 380));
  const v = edge.v(u);
  const tip = lerp(0.38, BRUSH[Math.floor(t / 105) % BRUSH.length], 0.5);
  return { x: at.x + (u - 0.5) * SIDE - look * 0.44 * FISH.long, y: at.y + (v - MID) * SIDE - (tip - 0.5) * FISH.high, look, paints: true };
}

function moveFish(t, dt) {
  const goal = fishGoal(t);
  const half = (FISH.long / 2) * cam.z + 4;
  if (!roam && !glide?.back) goal.x = clamp(goal.x, toWorld(half, 0).x, toWorld(width - half, 0).x); // he does not follow the view about
  if (fish.away) Object.assign(fish, { x: goal.x, y: goal.y, away: false });
  const [dx, dy] = [goal.x - fish.x, goal.y - fish.y];
  const far = Math.hypot(dx, dy);
  const pull = 1 - Math.exp(-dt * (goal.paints && far < 40 ? 14 : 3.4));
  fish.x += dx * pull;
  fish.y += dy * pull;
  fish.paints = goal.paints && far < 46;
  fish.low = clamp((fish.low || 0) + (goal.ground !== undefined && far < 60 ? dt : -dt) / 0.4);
  if (goal.ground !== undefined) fish.ground = goal.ground;
  // He looks where he goes, and turns to his work when he is there.
  fish.face = clamp(fish.face + (far > 50 ? -Math.sign(dx) : goal.look || 1) * (dt / 0.12), -1, 1);
  fish.tilt = lerp(fish.tilt || 0, clamp(dy / 260, -0.35, 0.35), pull);
}

function drawFish(t, g = ctx) {
  const { frames, width: w, height: h } = window.ASSETS.people[fish.paints ? 'bream-peint' : 'bream-nage'];
  const at = toScreen(fish);
  const k = (FISH.long * cam.z) / w;
  const turn = Math.abs(fish.face) < 0.15 ? 0.15 : fish.face;
  if (g === ctx && fish.low > 0) blot(at.x, toScreen(fish).y + (fish.ground - fish.y) * cam.z, FISH.long * 0.36 * cam.z, 0.5 * fish.low);
  g.save();
  g.translate(at.x, at.y);
  g.scale(k * turn, k);
  g.rotate(-fish.tilt * Math.sign(turn));
  g.drawImage(IMG[fish.paints ? 'bream-peint' : 'bream-nage'], (Math.floor(t / 105) % frames) * w, 0, w, h, -w / 2, -h / 2, w, h);
  g.restore();
}

function drawDust(t) {
  puffs = puffs.filter((p) => t - p.at < 480);
  for (const puff of puffs) {
    const k = (t - puff.at) / 480;
    if (k < 0) continue;
    const at = toScreen(puff);
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + 0.3;
      const far = (30 + 34 * Math.sqrt(k) + (i % 3) * 6) * cam.z * (puff.small ? 0.3 : 1);
      const r = (4 + (i % 3) * 2) * (1 - k * 0.6) * cam.z;
      ctx.globalAlpha = 0.9 * clamp((1 - k) * 1.6);
      drawPuff(at.x + Math.cos(angle) * far, at.y + (puff.small ? -8 : 10) * cam.z + Math.sin(angle) * far * 0.45 - k * 10, r * (puff.small ? 3 : 5));
      ctx.globalAlpha = 1;
    }
  }
}

// ---------------------------------------------------------------- evening

let dusk = 0; // 0 day, 1 evening. The game opens by day, like the launch picture of the app, and evening falls then
let dark = false; // it is dark outside too, and a drawing of one's own stands there: the first start is by day
let chosen = null; // evening or not, as the menu or the button with the moon says, until night or day comes outside
let lastLook = ''; // which day it was there, and whether it was dark
const isEvening = () => (film ? filmDark() : chosen ?? dark); // in the film of the island days and nights go by
// It falls when it is dark outside, but not before a drawing of one's own has been placed: the app's first pages and pictures are by day.
const hasEvenings = (pieces) => pieces.some((p) => p.order >= 3);
// What one has, put away or not.
const owned = ({ pieces, shelf } = S) => [...pieces, ...shelf];
const allOwned = (state) => islesOf(state).flatMap(([, isle]) => owned(isle)); // on all islands
const darkOn = (pieces) => Clock.dark() && hasEvenings(pieces);
function lookOut() {
  const look = `${Clock.day()} ${Clock.dark()}`;
  if (lastLook && look !== lastLook) chosen = null;
  lastLook = look;
  if (!party && !film) dark = shown === 'visit' ? Clock.dark() : darkOn(allOwned(S));
}

function drawEvening(t) {
  if (dusk <= 0) return;
  // On clear ground the light may only fall on what is there: it is cut back to that afterwards.
  const there = whole < 1 && sheet('there', canvas.width, canvas.height);
  if (there) there[1].drawImage(canvas, 0, 0);
  Air.light(ctx, { width, height: alone ? height / 0.75 : height, dusk }); // the rose of the clouds below is not for an island alone
  // The lamps have their own sheet, filled from back to front, so what stands in front hides what is behind.
  const [glowC, glow] = sheet('glow', canvas.width, canvas.height);
  glow.setTransform(dpr, 0, 0, dpr, 0, 0);
  Air.moonlight(glow, airNow(t));
  glow.globalCompositeOperation = 'destination-out';
  const corner = toScreen(ground);
  glow.drawImage(ground.canvas, corner.x, corner.y, ground.w * cam.z, ground.h * cam.z);
  lamps(glow, t, S.pieces);
  if (whole > 0) drawFish(t, glow);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = dusk;
  ctx.drawImage(glowC, 0, 0, width, height);
  if (there) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.globalAlpha = 1;
    ctx.drawImage(there[0], 0, 0, width, height);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function lamps(glow, t, pieces) {
  const side = SIDE * cam.z;
  for (const piece of inOrder([...pieces, ...outsiders()])) {
    if (piece.outing) { glow.globalCompositeOperation = 'destination-out'; drawOuting(glow, piece.outing, t); continue; }
    if (lifted(piece) || growingOver(piece)) continue;
    const at = standing(piece, t);
    const look = lookOf(piece, t);
    const lamp = shownWhole(piece) && KIND[piece.id].lit; // made by lights.mjs
    glow.globalCompositeOperation = 'destination-out';
    drawPiece(glow, look, at.x, at.y, cam.z);
    if (lamp) {
      glow.globalCompositeOperation = 'source-over';
      drawPiece(glow, artOf(KIND[piece.id], '-lit'), at.x, at.y, cam.z);
      glow.globalCompositeOperation = 'destination-out';
      if (look[5]) drawSails(glow, look.slice(5), at.x, at.y, side);
    }
    drawResidents(glow, piece, t, at, cam.z);
  }
}

// ---------------------------------------------------------------- water

// A painted pond runs over: a brook from its rim to the shore in front of it, and a fall over the rock. It takes the right side if that is
// free, or the left; new land there stops it. pond -> { place, flow: 0 to 1, now, next: outlets, form: what next was made for }
const streams = new Map();

function dryUp(pond) {
  free(streams.get(pond)?.cover?.canvas);
  streams.delete(pond);
}

const beside = ({ x, y }, side) => (side > 0 ? { x: x + 1, y } : { x, y: y + 1 });

const LIP = 26; // the width of the fall where it leaves the land, in points at zoom 1
const WIDEST = LIP * 0.6 / U; // to either side of its middle, drops included

// The lawn straight down the screen at px: [top, bottom] of each stretch of it, from the back to the front, in units of U.
function lawnAt(form, px) {
  const cuts = [];
  for (const points of form.loops) {
    points.forEach(([x, y], i) => {
      const [u, v] = points[(i + 1) % points.length];
      if (x < px !== u < px) cuts.push((y + ((v - y) * (px - x)) / (u - x)) / 2);
    });
  }
  cuts.sort((a, b) => a - b);
  return Array.from({ length: cuts.length / 2 }, (_, i) => [cuts[2 * i], cuts[2 * i + 1]]);
}

// Whether a fall can hang from the shore near (px, py): the shore must run nearly straight across its whole width, with room
// under all of it. { y, slope: of the line along that shore, front: the outlines of the land in front } or null.
function lipAt(form, px, py, slope) {
  const columns = Array.from({ length: 25 }, (_, i) => {
    const dx = ((i - 12) / 12) * WIDEST * 2;
    const lawn = lawnAt(form, px + dx);
    const at = py + slope * dx;
    const shore = lawn.reduce((best, [, low]) => (best === null || Math.abs(low - at) < Math.abs(best - at) ? low : best), null);
    return { dx, lawn, shore };
  });
  const under = columns.filter((c) => Math.abs(c.dx) <= WIDEST + 1e-9);
  if (under.some((c) => c.shore === null)) return null;
  const y = under.reduce((sum, c) => sum + c.shore, 0) / under.length;
  const lean = under.reduce((sum, c) => sum + c.dx * c.shore, 0) / under.reduce((sum, c) => sum + c.dx ** 2, 0);
  if (Math.abs(lean) > 0.7 || under.some((c) => Math.abs(c.shore - y - lean * c.dx) > 0.09)) return null;
  // The next lawn below the pond's own shore is land in front.
  const next = columns.map(({ dx, lawn, shore }) => {
    const from = Math.min(y + lean * dx, shore ?? Infinity);
    return lawn.find(([top]) => top > from);
  });
  if (columns.some(({ dx }, i) => Math.abs(dx) <= WIDEST + 1e-9 && next[i] && next[i][0] - y - lean * dx < 0.5)) return null;
  // The lawn of that land.
  const front = [];
  let run = null;
  columns.forEach(({ dx }, i) => {
    const near = [i - 1, i, i + 1].filter((j) => next[j]);
    if (!near.length) { run = null; return; }
    if (!run) front.push((run = { top: [], foot: [] }));
    run.top.push([px + dx, Math.min(...near.map((j) => next[j][0]))]);
    run.foot.unshift([px + dx, Math.max(...near.map((j) => next[j][1]))]);
  });
  return { y, slope: clamp(lean, -0.6, 0.6), front: front.map(({ top, foot }) => [...top, ...foot]) };
}

// Where the water of a pond could leave the land: { side, x, y, slope, front } in units of U on the screen; front: outlines of the lawn before it.
function outlet(pond, form, taken = reach) {
  const [px, py] = [pond.x - pond.y, pond.x + pond.y];
  for (const side of [1, -1]) {
    if (taken.has(keyOf(beside(pond, side)))) continue;
    let best = null;
    for (const points of form.loops) {
      points.forEach(([x, y], i) => {
        const [a, b] = [points[(i + points.length - 3) % points.length], points[(i + 3) % points.length]];
        if (b[0] >= a[0]) return; // turned away from us
        const slope = (b[1] - a[1]) / 2 / (b[0] - a[0]);
        const far = Math.hypot(x - px - side * 0.76, (y - py - 0.3) * 0.7) + Math.max(0, Math.abs(slope) - 0.55) * 0.4;
        if (far >= 0.6 || (best && far >= best.far)) return;
        const lip = lipAt(form, x, y / 2, slope);
        // The brook must come to it from behind, not from under its near end, and no rock may stand before it.
        if (lip && side * lip.slope < 0.12 && Land.inSight(form, { x, y: lip.y, slope: lip.slope, half: LIP / 2 / U }) > 0.7) best = { far, x, ...lip };
      });
    }
    if (best) return { side, x: best.x, y: best.y, slope: best.slope, front: best.front };
  }
  return null;
}

// The land that stands in front of a fall, as a stencil that is cut out of the water: { canvas, x, y, w, h: world points }.
function coverOf({ x: lx, y: ly, slope, front }) {
  const [x, y, w] = [(lx - 0.62) * U, (ly - 0.3) * U, 1.24 * U];
  const h = ground.y + ground.h - y;
  const k = ground.canvas.width / ground.w;
  const [c, g] = make(Math.ceil(w * k), Math.ceil(h * k));
  Land.front(g, ground.form, { U: U * k, ox: -x * k, oy: -y * k }, { x: lx, y: ly, slope, half: WIDEST }, front);
  return { canvas: c, x, y, w: c.width / k, h: c.height / k };
}

function moveWater(dt) {
  const ponds = S.pieces.filter((p) => p.id === 'pond' && shownWhole(p));
  for (const [pond, { place }] of streams) if (!ponds.includes(pond) || place !== keyOf(pond) || changing(pond)) dryUp(pond);
  let moving = false;
  for (const pond of ponds) {
    if (changing(pond)) continue;
    if (!streams.has(pond)) streams.set(pond, { place: keyOf(pond), flow: 0, now: null, next: null, form: null });
    const s = streams.get(pond);
    if (!landMoving && s.form !== ground.form) Object.assign(s, { form: ground.form, next: outlet(pond, ground.form) });
    if (s.flow === 0 && !landMoving) s.now = s.next;
    if (s.now && !landMoving && (s.over !== ground || s.lip !== s.now)) {
      free(s.cover?.canvas);
      Object.assign(s, { over: ground, lip: s.now, cover: coverOf(s.now) });
    }
    const steady = landMoving || s.now === s.next || (s.now && s.next && Math.hypot(s.now.x - s.next.x, s.now.y - s.next.y) < 0.03 && String(s.now.front) === String(s.next.front));
    // It holds its water while it walks, where the fall would run down a leg.
    const { left, right } = ground.form.bounds;
    const onLeg = stand > 0.1 && s.now && Math.abs(s.now.x - (left + right) / 2) < 1.2;
    // While land moves the fall goes on only where the shore stays under it, and a brook is painted only for a pond that stands still.
    const adrift = landMoving && s.now && Math.abs(ground.form.inside(s.now.x, 2 * s.now.y)) > 0.14;
    const hops = landing?.piece === pond || stamps.some((one) => one.piece === pond && last - one.at < 380);
    const goal = s.now && steady && !onLeg && !adrift && !hops && !lifted(pond) && !reach.has(keyOf(beside(pond, s.now.side))) ? 1 : 0;
    if (s.flow !== goal) { s.flow = isSeen ? clamp(s.flow + (goal ? dt / 0.9 : -dt / (adrift ? 0.1 : 0.2))) : goal; moving = true; }
  }
  return moving;
}

function drawWater(pond, t) {
  const at = standing(pond, t);
  const z = cam.z;
  Water.sparkle(ctx, { x: at.x, y: at.y - 2 * z, w: 64 * z, t, z });
  const s = streams.get(pond);
  if (!s?.now || s.flow <= 0) return;
  const { side, x, y, slope } = s.now;
  const lip = toScreen({ x: x * U, y: y * U });
  const points = [[16, 6.5], [33, 14.5], [46, 14]].map(([dx, dy]) => [at.x + side * dx * z, at.y + dy * z]);
  const last = points.at(-1);
  points.push([lerp(last[0], lip.x, 0.5), lerp(last[1], lip.y, 0.5) - 3 * z], [lip.x, lip.y]);
  ctx.save();
  ctx.globalAlpha = s.flow;
  Water.brook(ctx, { points, w: 15 * z, t, z, lip: { w: LIP * z, slope } });
  ctx.restore();
  // The fall on a sheet of its own, less the land in front of it.
  const { cover } = s;
  const corner = toScreen(cover);
  const [w, h] = [Math.ceil(cover.w * z * dpr), Math.ceil(clamp(height - corner.y, 1, cover.h * z + 40) * dpr)]; // pixels
  const [c, g] = roomy(`fall ${[...streams.keys()].indexOf(pond)}`, w, h);
  g.setTransform(dpr, 0, 0, dpr, -corner.x * dpr, -corner.y * dpr);
  Water.fall(g, { x: lip.x, y: lip.y, w: LIP * z, t, z, slope, mirror: side < 0 });
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(cover.canvas, corner.x, corner.y, cover.w * z, cover.h * z);
  g.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = s.flow;
  ctx.drawImage(c, 0, 0, w, h, corner.x, corner.y, w / dpr, h / dpr);
  // Mossy stones hold the water on both sides where it leaves the land, as large as there is land under them.
  landArt.banks.forEach((stones, right) => {
    const way = right ? 1 : -1;
    const dx = way * 0.5 * LIP * z;
    const item = stones[(pond.x * 2 + pond.y + right) % stones.length];
    const size = [1, 0.8, 0.6].find((k) => ground.form.inside(x + way * ((0.5 * LIP) / U + 0.8 * item.w * k), 2 * (y + slope * way * ((0.5 * LIP) / U + 0.8 * item.w * k))) > -0.03);
    if (size) Land.put(ctx, item, lip.x + dx, lip.y + slope * dx + 1.5 * z, U * z * size);
  });
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- which island

// Another island comes on the screen; each keeps its own save.
function showIsland(which) {
  endFilm();
  save();
  const was = shown;
  shown = which;
  const state = load();
  shown = was;
  cross(isleOf(state), () => { shown = which; begin(state); Menu.write(); tellIsland(); });
}

function begin(state) {
  owned().forEach(dry);
  S = state;
  stamps = []; puffs = []; flights = [];
  drag = landing = spots = party = pour = label = said = shows = replay = meeting = null;
  [...streams.keys()].forEach(dryUp);
  fish.away = true;
  folkFor = '';
  outings = [];
  nextOuting = OUT.first;
  hand = { scroll: 0, speed: 0, back: null };
  lookOut();
  if (!ground) return; // the pictures are still coming: start() makes the land
  const other = wear(isleOf(S));
  glide = other ? null : glide;
  if (other) makePictures(); // the ground too
  frameIsland([], true);
  if (!other) buildGround();
  Menu.visits(shown !== 'own');
  if (shown === 'own') S.hints.opened ??= toldUpTo(S) ?? openUpTo(S); // what was open before is no news
  Voyage.look();
}

// A friend's island, from a card that somebody sent: to walk around, not to touch.
let tag = ''; // whose it is, on a paper at the top

function visit(card, title) {
  const pieces = [];
  const isle = ISLE[card?.isle] ? card.isle : 'home';
  // The card comes from somebody else: only what this game knows, and can stand there.
  for (const one of Array.isArray(card?.pieces) ? card.pieces : []) {
    const { id, x, y, paint } = one ?? {};
    if (!Object.hasOwn(KIND, id) || (KIND[id].isle ?? isle) !== isle || !Number.isInteger(x) || !Number.isInteger(y) || !valid(x, y) || pieceAt({ x, y }, pieces)) continue;
    pieces.push({ id, x, y, paint: clamp(paint, 0, KIND[id].steps) || 0, order: pieces.length });
  }
  if (!pieces.length) return;
  for (const piece of pieces) if (finished(piece)) moveIn(piece, pieces, []);
  endFilm();
  letGo();
  save();
  Menu.close();
  cross(isle, () => {
    shown = 'visit';
    tag = [...String(title ?? '')].slice(0, 60).join('');
    Menu.tend(); // the paper over the cards goes with them
    begin({ ...fresh(), isle, seen: true, order: pieces.length, pieces });
  });
}

function goBack() {
  ashore(); // the friend's island had not come yet
  if (shown !== 'visit') return;
  letGo();
  cross(isleOf(kept.own), () => { shown = 'own'; begin(load()); });
}

// Clear of the button at its side, smaller for a long name, and cut where even that does not do.
function drawTag() {
  if (!tag) return;
  const room = width - 148;
  const size = clamp((room / textWidth(tag, 100)) * 100, 13, 18 * large);
  let text = tag;
  for (let letters = [...tag]; textWidth(text, size) > room && letters.length > 1;) { letters.pop(); text = `${letters.join('').trimEnd()}…`; }
  const [w, h] = [textWidth(text, size) + 28, Math.round(size + 18)];
  paper(ctx, (width - w) / 2, safe.top + 12, w, h, 18, tone(PAPER));
  words(ctx, text, width / 2, safe.top + 12 + h / 2, size);
}

// ---------------------------------------------------------------- the frame

// From back to front, where they show.
const inOrder = (things) => [...things].sort((a, b) => byDepth(shownAt(a), shownAt(b)));

// What has been drawn so far, no stronger than the game is there.
function fadeAll() {
  if (whole >= 1) return;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = `rgba(0,0,0,${whole})`;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
}

function draw(t) {
  drawGame(t);
}

function drawGame(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (whole < 1) ctx.clearRect(0, 0, width, height);
  if (whole > 0) {
    Air.sky(ctx, airNow(t));
    drawBank();
    fadeAll();
  }
  // The island rides with the walk; the boots on the ground and the sky do not.
  lean = sway(t);
  const two = stand > 0 && (whole === 1 || legged) ? legs() : null;
  drawLoose(t);
  if (whole > 0) {
    ctx.globalAlpha = whole;
    drawBank(true);
    ctx.globalAlpha = 1;
  }
  if (two) {
    ctx.globalAlpha = stand;
    for (const leg of two) Legs.shadow(ctx, leg, soles - 1);
    ctx.globalAlpha = clamp(stand * 4);
    for (const leg of two) drawLeg(leg);
    drawTreads(t, two);
  }
  const free = freeNow();
  for (const cell of free) drawPlace(cell, t, true);
  const corner = toScreen(ground);
  ctx.drawImage(ground.canvas, corner.x, corner.y, ground.w * cam.z, ground.h * cam.z);
  drawLanes();
  drawTarget(t);
  for (const piece of inOrder([...S.pieces, ...ground.wild, ...free, ...outsiders()])) {
    if (piece.outing) { drawOuting(ctx, piece.outing, t); continue; }
    if (piece.free) { drawPlace(piece, t); continue; }
    if (!piece.id) { drawWild(piece, t); continue; }
    if (lifted(piece)) continue;
    const at = standing(piece, t);
    if (spots?.upgrades.includes(piece) && !growingOver(piece) && landing?.piece !== piece) drawRim(piece, at, t);
    ctx.globalAlpha = growingOver(piece) ? 0.3 : changing(piece) ? 0.75 : 1;
    const zoom = cam.z * (1 + 0.03 * ease(piece._held || 0));
    drawPiece(ctx, lookOf(piece, t), at.x, at.y, zoom);
    ctx.globalAlpha = 1;
    if (piece.id === 'pond' && shownWhole(piece)) drawWater(piece, t);
    drawResidents(ctx, piece, t, at, zoom);
  }
  if (whole > 0) { ctx.globalAlpha = whole; drawFish(t); ctx.globalAlpha = 1; }
  drawDust(t);
  const weather = !quiet.matches && { isle: worn, images: IMG, t, dusk, width, height, floor: handTop(), whole };
  if (weather) Weather.draw(ctx, weather);
  drawEvening(t);
  for (const piece of inOrder(S.pieces)) drawSmoke(piece, t);
  if (weather) Weather.shine(ctx, weather);
  if (whole < 1) { // what lies over the island comes when all the rest is there; the hand rises with it
    if (whole > 0 && shown !== 'visit' && shown !== 'film') drawHand(t, 1 - ease(whole));
    drawStamps(t); // but what has just been painted is seen on the island alone too
    return;
  }
  if (shown === 'visit') { drawTag(); drawMeeting(t); return; } // nothing to take, to walk or to count
  if (film) { drawFilm(); return; }
  drawLabel(t);
  drawHand(t, 1 - ease(clamp((t - filmGone) / 450)));
  drawWalk(t);
  drawStamps(t);
  drawCounter();
  drawCarried(t);
  drawMeeting(t);
  drawGrow();
  drawSaid(t);
}

// Where something is on its way home: k is how much of the way it has gone.
function flightAt({ from, to, at, speed }, t) {
  const s = (t - at) / 1000;
  const end = to();
  const k = 1 - spring(1, 0, s, 16);
  return { x: end.x + spring(from.x - end.x, speed.x, s, 16), y: end.y + spring(from.y - end.y, speed.y, s, 16), zoom: lerp(from.zoom, end.zoom, k), k };
}
const home = (flight, t) => { const { x, y } = flightAt(flight, t); const end = flight.to(); return t - flight.at > 500 || (t - flight.at > 60 && Math.hypot(x - end.x, y - end.y) < 1.5); };

function drawCarried(t) {
  for (const flight of flights) {
    const { x, y, zoom, k } = flightAt(flight, t);
    if (flight.piece) { carry(flight.piece, x, y, zoom, t); continue; }
    ctx.globalAlpha = clamp((1 - k) / 0.3); // a drawing melts into its card
    if (flight.stored) carry(flight.stored, x, y, zoom, t); else drawPiece(ctx, inkOf(flight.id), x, y, zoom);
    ctx.globalAlpha = 1;
  }
  if (!drag) return;
  const k = ease(clamp((t - drag.at) / 160));
  const x = lerp(drag.from.x, drag.pos.x, k);
  const y = lerp(drag.from.y, drag.pos.y, k);
  const zoom = lerp(drag.from.zoom, cam.z * 1.04, k);
  const [house] = drag.upgrades;
  if (house && !drag.target) hint('Agrandis', middleOf(house), topOf(house) + 1, { alpha: clamp((t - drag.at - 200) / 180) });
  ctx.fillStyle = 'rgba(40,30,20,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + 22 * zoom, 52 * zoom, 20 * zoom, 0, 0, 7);
  ctx.fill();
  const busy = drag.target && pieceAt(drag.target);
  const id = busy && drag.upgrades.includes(busy) ? upgradeOf(busy.id).id : drag.id;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(drag.turn);
  const own = drag.piece || drag.stored;
  if (own) carry(own, 0, 0, zoom, t); else drawPiece(ctx, inkOf(id), 0, 0, zoom);
  ctx.restore();
  const alpha = clamp((t - drag.at) / 120);
  const top = Math.max(safe.top + 102, y + (KIND[id].box[1] - MID) * SIDE * zoom - 3);
  const aside = asideAt(top - 32 * large - 9);
  if (drag.piece) { // the cards take it back
    const tip = handTop() - Menu.room() - 2;
    if (drag.stores) hint(drag.over ? 'Lâche pour le ranger' : 'Pose-le ici pour le ranger', width / 2, tip, { alpha: clamp((t - drag.at - 250) / 180), aside: walkShows() ? 98 : 12 });
    return;
  }
  if (!drag.places.length) hint('L’île est pleine', x, top, { alpha, aside });
  else if (drag.stored && finished(drag.stored)) bubble('Déjà peint', x, top, { alpha, aside });
  else if (figures) bubble(`${count(Math.ceil(KIND[id].steps - (drag.stored?.paint || 0) - HAIR))} pas`, x, top, { alpha, aside });
}

// A piece in the air, with who lives in it.
function carry(piece, x, y, zoom, t) {
  drawPiece(ctx, lookOf(piece, t), x, y, zoom);
  drawResidents(ctx, piece, t, { x, y }, zoom);
}

// ---------------------------------------------------------------- placing

// Where the carried thing is, and which place it would take. A drawing hangs above the finger. A piece is held where it was touched, and stays over
// its place until the finger has moved.
function aim() {
  const { finger, start, hold } = drag;
  const z = cam.z;
  let at = { x: finger.x, y: finger.y - 70 };
  const farFrom = (c) => Math.abs(at.x - c.x) / ((W / 2) * z) + Math.abs(at.y - c.y) / ((W / 4) * z);
  let target = null;
  let best = 1.4;
  if (hold) {
    if (Math.hypot(finger.x - start.x, finger.y - start.y) > 12) drag.moved = true;
    const home = toScreen(worldOf(drag.piece));
    at = drag.moved ? { x: finger.x + hold.x * z, y: finger.y + (hold.y - 16) * z } : { x: home.x, y: home.y - 14 * z };
    best = Math.min(best, farFrom(home)); // it goes nowhere as long as it is nearest to its own place
  }
  if (drag.moved && finger.y < handTop() - 6) {
    for (const cell of drag.places) {
      const far = farFrom(toScreen(worldOf(cell)));
      if (far < best) { best = far; target = cell; }
    }
  }
  const over = Boolean(drag.piece && drag.moved && finger.y >= handTop() - 6);
  if (over && !drag.over && drag.stores) Phone.feel('selection');
  drag.over = over;
  if (target && keyOf(target) !== drag.felt) { drag.felt = keyOf(target); Phone.feel('selection'); }
  drag.target = target;
  drag.turn = 0;
  if (target) {
    const c = toScreen(worldOf(target));
    at.x = lerp(at.x, c.x, 0.32);
    at.y = lerp(at.y, c.y - 14 * z, 0.32);
    drag.turn = clamp((c.x - at.x) / 400, -0.08, 0.08);
  } else { // never out of the picture, nor under the steps that wait
    at.x = clamp(at.x, 0.3 * W * z, width - 0.3 * W * z);
    at.y = Math.max(at.y, safe.top + 100 + (MID - KIND[drag.id].box[1]) * SIDE * z);
  }
  // Where it would jump, what is left of the way fades within 160 ms.
  const mark = `${target && keyOf(target)} ${drag.moved}`;
  if (drag.pos && mark !== drag.mark) drag.gap = { x: drag.pos.x - at.x, y: drag.pos.y - at.y, at: now() };
  drag.mark = mark;
  const left = drag.gap ? 1 - ease(clamp((now() - drag.gap.at) / 160)) : 0;
  drag.pos = left ? { x: at.x + drag.gap.x * left, y: at.y + drag.gap.y * left } : at;
}

// Something is in the hand now: `free` are its free places.
function lift(free) {
  meeting = null;
  spots = { cells: drag.places, upgrades: drag.upgrades, at: drag.at, gone: Infinity, missed: Infinity };
  Phone.feel('light');
  frameIsland(free);
  aim();
}

// A card with something on the shelf brings that back before it brings a new one: the last that was put away.
const storedFor = (id) => S.shelf.filter((p) => rootOf(p.id) === id);

function takeCard(id, finger, rect) {
  const stored = storedFor(id).at(-1);
  const houses = stored ? [] : S.pieces.filter((p) => finished(p) && upgradeOf(p.id) && rootOf(p.id) === id);
  const free = freePlaces(S.pieces);
  flights = flights.filter((flight) => flight.piece || flight.card !== id);
  drag = {
    kind: 'card', id: stored?.id || id, card: id, stored, finger, at: now(), moved: true, upgrades: houses,
    places: [...free, ...houses.map((p) => ({ x: p.x, y: p.y }))],
    from: { x: rect.x + rect.w / 2, y: rect.y + 44, zoom: 0.4 },
  };
  lift(free);
}

function takePiece(piece, finger) {
  const others = S.pieces.filter((p) => p !== piece);
  const free = others.length ? freePlaces(others) : [];
  const at = toScreen(worldOf(piece));
  const flying = flights.find((flight) => flight.piece === piece);
  const from = flying ? flightAt(flying, now()) : { ...standing(piece, now()), zoom: cam.z * (1 + 0.03 * ease(piece._held || 0)) };
  flights = flights.filter((flight) => flight !== flying);
  piece._held = 0;
  drag = {
    kind: 'piece', id: piece.id, piece, finger, at: now(), moved: false, upgrades: [], stores: others.length > 0 && staysWhole(others),
    start: { ...finger }, hold: { x: (at.x - finger.x) / cam.z, y: (at.y - finger.y) / cam.z },
    places: [...free, ...others.map((p) => ({ x: p.x, y: p.y }))],
    from,
  };
  lift(free);
}

function place(piece, cell, from, t) {
  piece.x = cell.x;
  piece.y = cell.y;
  landing = { piece, from, at: t };
  const at = worldOf(cell);
  puffs.push({ x: at.x, y: at.y, at: t + 130 });
  setTimeout(() => { Phone.feel('medium'); Sound.play('laid'); }, 130);
}

// The finger lets go; it was `speed` fast.
function drop(speed = { x: 0, y: 0 }) {
  const d = drag;
  const t = now();
  let { target } = d;
  if (d.over && d.stores) { putAway(d, t, speed); return; }
  if (d.over) say(S.pieces.length > 1 ? 'Sans lui, l’île serait coupée en deux' : 'L’île a besoin de lui', 2600, () => ({ x: middleOf(d.piece), y: topOf(d.piece) }), 300);
  if (!target && unlearned() && d.kind === 'card' && d.finger.y < handTop() - 6) { // the very first drawing cannot miss
    const far = (cell) => { const at = toScreen(worldOf(cell)); return Math.hypot(at.x - d.pos.x, at.y - d.pos.y); };
    [target] = [...d.places].sort((a, b) => far(a) - far(b));
  }
  if (!target || (d.piece && same(target, d.piece))) { sendBack(d, t, speed); return; }
  const from = { x: d.pos.x, y: d.pos.y };
  drag = null;
  spots.gone = t;
  if (d.kind === 'card') {
    let piece = pieceAt(target);
    if (d.stored) { // as it was, with its paint and its turn
      piece = d.stored;
      S.shelf = S.shelf.filter((p) => p !== piece);
      S.pieces.push(piece);
    } else {
      if (piece) piece.id = upgradeOf(piece.id).id;
      else S.pieces.push((piece = { id: d.id, x: target.x, y: target.y }));
      Object.assign(piece, begunNow());
    }
    place(piece, target, from, t);
    pourFrom = t + 350;
    S.seen = true;
    delete S.hints.laid;
  } else {
    const other = pieceAt(target);
    if (other) { // they change places
      const at = toScreen(worldOf(other));
      Object.assign(other, { x: d.piece.x, y: d.piece.y });
      flights.push({ piece: other, at: t, speed: { x: 0, y: 0 }, from: { x: at.x, y: at.y, zoom: cam.z }, to: () => ({ ...toScreen(worldOf(other)), zoom: cam.z }) });
    }
    place(d.piece, target, from, t);
    S.hints.moved = 1;
  }
  frameIsland();
  save();
}

const begunNow = () => ({ paint: 0, order: S.order++, day: Clock.day() });

// The button under a drawing (paper.js): it is made larger where it stands.
function growIt() {
  const kind = mayGrow();
  if (!kind) return;
  const { piece } = meeting;
  if (waits()) {
    Phone.feel('selection');
    meeting.ms = Math.max(meeting.ms, now() - meeting.at + 3000);
    say('Un dessin à la fois', 2400, () => { const { x, y, w } = growButton(kind); return { x: x + w / 2, y: y - 2 }; });
    return;
  }
  const t = now();
  const at = toScreen(worldOf(piece));
  leaveFolk();
  Object.assign(piece, { id: kind.id, ...begunNow() });
  place(piece, piece, { x: at.x, y: at.y - 46 * cam.z }, t);
  pourFrom = t + 900;
  save();
}

// Off the island and onto its card: nothing it has is lost.
function putAway({ piece, pos }, t, speed) {
  drag = null;
  spots.gone = t;
  S.pieces = S.pieces.filter((p) => p !== piece);
  S.shelf.push(piece);
  stamps = stamps.filter((stamp) => stamp.piece !== piece);
  const card = rootOf(piece.id);
  const index = CARDS.findIndex((kind) => kind.id === card);
  showCard(index);
  const over = () => { const r = cardRect(index); return { x: r.x + r.w / 2, y: r.y + 44, zoom: 0.35 }; };
  flights.push({ card, stored: piece, at: t, speed, from: { x: pos.x, y: pos.y, zoom: cam.z }, to: over });
  Phone.feel('medium');
  Sound.play('laid');
  if (!S.hints.shelf) {
    S.hints.shelf = 1;
    say('Rangé\u00a0! Sa carte le ramène tel quel', 3600, () => { const r = cardRect(index); return { x: r.x + r.w / 2, y: r.y + 1 }; }, 500);
  }
  frameIsland();
  save();
}

// The very first drawing, chosen in the app's first start while the island hangs alone above it: it comes down on the place that has the most
// neighbours. Chosen anew before a step has painted it, it becomes the other one.
function layFirst(id) {
  if (shown !== 'own' || !ground || !CARDS.some((kind) => kind.id === id)) return;
  const [mineOwn, ...more] = S.pieces.filter((p) => p.order >= 3);
  if (more.length || (mineOwn ? mineOwn.id === id || mineOwn.paint > 0 || !S.hints.laid : S.seen)) return;
  letGo();
  const near = (cell) => around(cell).filter((one) => pieceAt(one)).length;
  const cell = mineOwn || freePlaces(S.pieces).sort((a, b) => near(b) - near(a))[0];
  if (!cell) return;
  const piece = mineOwn || { x: cell.x, y: cell.y, ...begunNow() };
  dry(piece);
  piece.id = id;
  if (!mineOwn) S.pieces.push(piece);
  const t = now();
  const at = toScreen(worldOf(piece));
  place(piece, piece, { x: at.x, y: at.y - 60 * cam.z }, t);
  pourFrom = t + 900;
  S.seen = true;
  S.hints.laid = 1;
  frameIsland([], false, 800);
  save();
}

// Whoever has not carried a card yet is shown how, and cannot miss.
const unlearned = () => !S.seen || Boolean(S.hints.laid);

// Back to its card, or to the place it came from. Let go beside the free places, these show themselves twice before they leave.
function sendBack(d, t, speed = { x: 0, y: 0 }) {
  const index = CARDS.findIndex((k) => k.id === d.card);
  drag = null;
  const missed = d.kind === 'card' && d.finger.y < handTop() - 6;
  Object.assign(spots, missed ? { missed: t, gone: t + 560 } : { gone: t });
  flights.push({
    piece: d.piece, id: d.id, card: d.card, stored: d.stored, at: t, speed, from: { x: d.pos.x, y: d.pos.y, zoom: cam.z },
    to: d.piece
      ? () => ({ ...toScreen(worldOf(d.piece)), zoom: cam.z })
      : () => { const r = cardRect(index); return { x: r.x + r.w / 2, y: r.y + 44, zoom: 0.35 }; },
  });
  frameIsland();
}

// ---------------------------------------------------------------- the finger

let touch = null; // { id, x, y, at, mode, trail: where it was lately, second: another finger, { id, x, y }, ... }
let skyAt = null; // the last touch on the sky, { x, y, at }

const point = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

// Whether the picture of a piece covers a point of the world.
function covers(piece, w) {
  const at = worldOf(piece);
  const u = (w.x - at.x) / SIDE + 0.5;
  const v = (w.y - at.y) / SIDE + MID;
  return u >= 0 && u < 1 && v >= 0 && v < 1 && KIND[piece.id].hit[Math.floor(v * 24) * 24 + Math.floor(u * 24)] === '1';
}

// The front-most piece under a point of the screen: its picture first, then its land.
function pieceUnder(x, y) {
  const w = toWorld(x, y);
  const list = [...S.pieces].sort(byDepth).reverse();
  return list.find((p) => covers(p, w)) || list.find((p) => {
    const at = worldOf(p);
    return Math.abs(w.x - at.x) / (W / 2) + Math.abs(w.y - at.y) / (W / 4) <= 1;
  });
}

// Who stands under it, unless something in front hides them. They are small: a finger may miss by a little.
function folkUnder(x, y) {
  const w = toWorld(x, y);
  const stands = (piece, one) => {
    const feet = feetOf(piece, one);
    if (!feet) return false;
    const at = worldOf(piece);
    const { high } = window.PEOPLE[one];
    return Math.abs(w.x - at.x - feet.x) < high * 0.45 + 4 / cam.z && w.y < at.y + feet.y + 8 / cam.z && w.y > at.y + feet.y - high - 4 / cam.z;
  };
  for (const piece of [...S.pieces, ...outsiders()].sort(byDepth).reverse()) {
    if (piece.outing) { if (stands(piece.outing.piece, piece.outing.name)) return piece.outing; continue; }
    const name = piece.who?.find((one) => !isOut(piece, one) && stands(piece, one));
    if (name) return { piece, name };
    if (covers(piece, w)) return null;
  }
  return null;
}

// How fast the finger moves, in points a second, from its last 80 ms.
function speedOf({ trail }, t = now()) {
  const from = trail.find((p) => t - p.at < 80);
  if (!from || t - from.at < 8) return { x: 0, y: 0 };
  const to = trail.at(-1);
  return { x: ((to.x - from.x) * 1000) / (t - from.at), y: ((to.y - from.y) * 1000) / (t - from.at) };
}

function down(e) {
  e.preventDefault();
  if (Phone.away || alone) return;
  title.classList.add('gone');
  if (crossing) return;
  if (touch) {
    if (!e.isPrimary) { addFinger(e); return; }
    letGo(); // the first finger down again, though nobody said that it was lifted
  }
  if (Menu.open) { Menu.close(); return; }
  const hurries = Boolean(party || pour); // this touch says « go on » to what is under way, and calls nobody
  if (party) endParty(true);
  const p = point(e);
  touch = { id: e.pointerId, start: p, ...p, at: now(), mode: 'none', trail: [], hurries };
  canvas.setPointerCapture(e.pointerId);
  wake();
  if (p.y < handTop()) stopView();
  if (film) return;
  if (shown === 'visit') { // a finger can only greet who lives there
    const who = folkUnder(p.x, p.y);
    const greeted = who?.piece || pieceUnder(p.x, p.y);
    if (greeted) Object.assign(touch, { mode: 'hold', piece: greeted, meets: greeted, who: who?.name });
    else if (p.y < handTop()) touch.mode = 'sky';
    return;
  }
  if (growAt(p)) { touch.mode = 'grow'; return; }
  const b = walkButton();
  if (walkShows() && Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 6) {
    touch.mode = 'walk';
    walking = true;
    leaveFolk();
    Phone.feel('light');
    return;
  }
  const tab = tabAt(p);
  if (tab) { leaveFolk(); Object.assign(touch, { mode: 'tab', tab }); return; }
  const card = CARDS.findIndex((_, n) => { const r = cardRect(n); return p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 4 && p.y <= r.y + r.h + 4; }); // the gaps count too
  if (card >= 0) {
    leaveFolk();
    Object.assign(touch, { mode: 'card', card, scroll: stretched(hand.scroll) });
    Object.assign(hand, { speed: 0, back: null });
    return;
  }
  if (pour) pour.rate = Math.max(pour.rate, S.bank / 0.4); // whoever cannot wait has the rest at once
  if (underPaper(p.x, p.y)) { leaveFolk(); return; }
  const who = folkUnder(p.x, p.y);
  const out = who && isOut(who.piece, who.name);
  const piece = (!out && who?.piece) || pieceUnder(p.x, p.y); // whoever is out does not bring the home along: a finger that rests carries what they pass
  if (!piece && !who) { if (p.y < handTop()) touch.mode = 'sky'; else leaveFolk(); return; }
  Object.assign(touch, { mode: 'hold', piece, meets: who?.piece || piece, who: who?.name });
  if (piece) touch.timer = setTimeout(() => {
    touch.mode = 'carry';
    takePiece(piece, { x: touch.x, y: touch.y });
  }, 350);
}

// It runs on or goes back by itself: a finger that comes down stops it, and that is all it does.
function stopView() {
  const leaves = Boolean(glide?.back);
  if (leaves) beginRoam();
  if (!roam) return;
  touch.stops = leaves || (!roam.rests && Math.hypot(roam.speed.x, roam.speed.y) > 60);
  Object.assign(roam.speed, { x: 0, y: 0 });
  touch.mode = 'none';
}

// Two fingers have the view, unless the first one carries something, or is on the hand.
function addFinger(e) {
  const p = point(e);
  if (touch.second || !['hold', 'sky', 'roam', 'none'].includes(touch.mode) || !mayRoam() || Math.max(p.y, touch.start.y) >= handTop()) return;
  clearTimeout(touch.timer);
  touch.second = { id: e.pointerId, ...p };
  canvas.setPointerCapture(e.pointerId);
  beginRoam();
  wake();
}

function move(e) {
  if (!touch) return;
  if (e.pointerId === touch.second?.id) {
    e.preventDefault();
    Object.assign(touch.second, point(e));
    if (touch.mode === 'roam') roamOn();
    wake();
    return;
  }
  if (e.pointerId !== touch.id) return;
  e.preventDefault();
  const p = point(e);
  const t = now();
  const dx = p.x - touch.start.x;
  const dy = p.y - touch.start.y;
  Object.assign(touch, p);
  touch.trail = [...touch.trail.filter((one) => t - one.at < 100), { ...p, at: t }];
  if (touch.mode === 'card' && Math.hypot(dx, dy) > 8) {
    touch.mode = dy < 0 && -dy > Math.abs(dx) * 0.7 ? 'take' : 'scroll';
    touch.from = p.x;
  }
  if (touch.mode === 'scroll') {
    if (said?.card) hush();
    hand.scroll = pulled(touch.scroll + touch.from - p.x);
    if (p.y < handTop() - 24) touch.mode = 'take';
  }
  if (touch.mode === 'take') {
    if (refused(touch.card)) touch.mode = 'none'; else {
      touch.mode = 'carry';
      takeCard(CARDS[touch.card].id, p, cardRect(touch.card));
    }
  }
  if (touch.mode === 'carry' && drag) { drag.finger = p; aim(); }
  if (touch.mode === 'roam') roamOn();
  if ((touch.mode === 'hold' || touch.mode === 'sky') && Math.hypot(dx, dy) > 10) {
    clearTimeout(touch.timer);
    touch.mode = 'none';
    if (mayRoam()) beginRoam(); // from here: the first points are not made up for
  }
  wake();
}

function up(e) {
  if (!touch) return;
  const { second } = touch;
  if (second && (e.pointerId === second.id || e.pointerId === touch.id)) { // the other finger goes on alone
    if (e.pointerId === touch.id) Object.assign(touch, second);
    Object.assign(touch, { second: null, trail: [], alone: now() });
    if (touch.mode === 'roam') beginRoam();
    return;
  }
  if (e.pointerId !== touch.id) return;
  if (e.type !== 'pointercancel') {
    if (drag) drop(speedOf(touch));
    else if (touch.mode === 'card') tapCard(touch.card);
    else if (touch.mode === 'tab' && tabAt(touch) === touch.tab) pickTab(touch.tab);
    else if (touch.mode === 'grow' && growAt(touch)) growIt();
    else if (touch.mode === 'sky') touchSky(touch);
    else if (touch.mode === 'hold' && !touch.stops) {
      const out = outingOf(touch.meets, touch.who);
      if (out) out.poke = now(); else touch.meets._poke = now();
      if (touch.who) Sound.play('folk');
      if (!touch.hurries) meet(touch.meets, touch.who);
    }
  }
  letGo();
}

// Whoever is close by is left. Two touches in a row bring the whole island back.
function touchSky({ x, y, hurries }) {
  const t = now();
  const twice = skyAt && t - skyAt.at < 380 && Math.hypot(x - skyAt.x, y - skyAt.y) < 44;
  skyAt = twice || hurries ? null : { x, y, at: t };
  if (roam && twice) endRoam();
  leaveFolk();
}

// The finger is gone; what it still carries goes back.
function letGo() {
  if (!touch) return;
  clearTimeout(touch.timer);
  if (touch.mode === 'walk') { walking = false; save(); }
  if (touch.mode === 'scroll') hand.speed = -speedOf(touch).x;
  if (touch.mode === 'roam') letRoam(now() - touch.alone < 160 ? { x: 0, y: 0 } : speedOf(touch)); // two fingers are never lifted quite at once
  if (drag) sendBack(drag, now());
  touch = null;
  wake();
}

// ---------------------------------------------------------------- when to draw

let asked = 0;
let toldEvening = null; // whether it was evening the last time: the app is told when that changes, as its own sky goes with the island's
let calm = false; // nothing moves but the floating, the smoke and the hint: every other beat of the screen will do, 30 pictures a second
let beat = 0; // the one that was drawn last
let last = 0;
let drawn = 0;
let busyLast = true;

// The game alone has its paint and its air to be heard; at the edge of a screen of the app it paints in silence.
const sounds = () => { const here = !alone && !Phone.away && arrived; Sound.scene({ paint: here && !party && !Voyage.open && (Boolean(pour) || walking) && drawings().length > 0, air: here ? ((film ? film.final : isEvening()) ? 'night' : 'day') : null }); };

function wake() {
  calm = false;
  if (ground && !Phone.away) asked ||= requestAnimationFrame(frame);
}

// The app has put something else over the island: nothing is drawn, nothing is painted and nothing knocks until enter(). What is walked
// meanwhile waits in Health. What was under way is put where it was going.
function leave() {
  hearFirst();
  endFilm();
  letGo();
  Voyage.close();
  endCrossing();
  flights = [];
  landing = null;
  forgetReplay();
  if (party) endParty(true);
  if (roam) frameIsland(framed, true);
  meeting = null;
  outings = []; // the picture that the app shows now has everybody at home
  Menu.close();
  save();
  if (ground) lighten(gameZoom()); // covered it may stay for hours
  nearby.clear(); // the browser may forget them meanwhile
  Phone.away = true;
  sounds();
  cancelAnimationFrame(asked);
  asked = 0;
  tellIsland();
  sendPictures(0, () => Phone.away);
}

function enter() {
  hearFirst();
  forgetReplay();
  const was = alone;
  Phone.away = false;
  alone = null;
  last = now();
  lookOut();
  Menu.besides(false);
  if (was && ground) { frameIsland(framed, false, 900); greet(); }
  if (!said && !meeting && tellGroups(2300)) save();
  Voyage.calls();
  wake();
}

// Behind a screen of the app: the island alone, still alive, and still painted with what is walked. again: after a walk, { order, paint }.
function showAlone({ top, bottom, near, walks, low, again: asked }) {
  if (!(bottom - top > 40)) return;
  walks = Boolean(walks) && !quiet.matches && bottom - top > 170; // without room for legs, or for whoever wants it still: close by the drawing
  const jump = hearFirst() || Phone.away || !arrived;
  endFilm();
  letGo();
  Voyage.close();
  endCrossing();
  if (party && !alone) endParty(true);
  Menu.close();
  hush();
  meeting = null;
  Phone.away = false;
  alone = { top, bottom, near: Boolean(near) && !walks, low, ...(walks && { walks }) };
  const close = alone.near || walks;
  if (!close) stage = { top, bottom };
  if (jump) whole = 0;
  last = now();
  lookOut();
  Menu.besides(true);
  if (asked) runReplay(asked); else forgetReplay();
  if (ground) { frameIsland([], jump, 800); if (jump) sharpen(); }
  if (arrived && !close) sendPictures(2000, () => alone && !alone.near && !strolls());
  wake();
}

// Moves everything on; true while something is still moving.
function update(t, dt) {
  if (glide) {
    const k = ease(clamp((t - glide.at) / glide.ms));
    cam = { z: lerp(glide.from.z, glide.to.z, k), x: lerp(glide.from.x, glide.to.x, k), y: lerp(glide.from.y, glide.to.y, k) };
    if (k >= 1) {
      glide = null;
      if (!party) sharpen();
    }
  }
  const travels = moveCrossing(dt);
  const films = moveFilm(t, dt);
  const roaming = moveRoam(t, dt);
  if (party && t - party.at > PARTY.stay) endParty();
  if (meeting && t - meeting.at > meeting.ms - 240) leaveFolk();
  if (meeting && t - meeting.at > meeting.ms) meeting = null;
  stamps = stamps.filter((s) => t - s.at < WELCOME[1]);
  walkOn(t, dt);
  sounds();
  moveReplay(t);
  const all = alone ? 0 : 1;
  if (whole !== all) {
    whole = clamp(whole + Math.sign(all - whole) * (dt / 0.55));
    if (whole === 1) { free(scratch.there?.[0]); delete scratch.there; }
  }
  const evening = (arrived || alone) && isEvening() ? 1 : 0;
  if (dusk !== evening) {
    dusk = alone && !whole && !isSeen ? evening : clamp(dusk + Math.sign(evening - dusk) * (dt / 1.5)); // the app opens at the hour it is
    Menu.dress('dusk', dusk.toFixed(3));
  }
  if (arrived && !film && toldEvening !== evening) { if (toldEvening !== null) tellIsland(); toldEvening = evening; Menu.lit(evening); }
  const greets = title.classList.contains('gone') ? 1 : 0;
  greeted = Math.min(greets, greeted + dt / 0.9);
  const spares = greets && figures && (S.linked || S.walked > 0 || spare() > 0) ? 1 : 0; // who has walked sees it with nothing in it too
  if (spares) spareText = count(spare());
  spared = clamp(spared + (spares ? dt : -dt) / 0.25);
  moveHand(t, dt);
  moveGrow(dt);
  if (landing && t - landing.at > 220) landing = null;
  flights = flights.filter((flight) => !home(flight, t));
  if (spots && t - spots.gone > 200) {
    spots = null;
    free(...rims.values());
    rims.clear();
  }
  Menu.tend();
  const wasMoving = landMoving;
  if (moveLand(dt)) growLand();
  else if (wasMoving) drawLand(false);
  settle(dt);
  const flowing = moveWater(dt);
  const coming = moveLanes(dt);
  const going = moveFolk(dt);
  moveOutings(t, dt);
  moveFish(t, dt);
  const hanging = moveSunAndMoon(dt);
  // The wind is in the mills, and more of it when the island walks. They start gently.
  let held = false;
  for (const piece of S.pieces) {
    // Under a resting finger it comes a little nearer: soon it can be carried.
    const holds = touch?.mode === 'hold' && touch.timer && touch.piece === piece && t - touch.at > 100;
    if (holds || piece._held) piece._held = clamp((piece._held || 0) + (holds ? dt / 0.25 : -dt / 0.15));
    held ||= holds || piece._held > 0 || t - piece._poke < 260;
    if (!KIND[piece.id].sails || !shownWhole(piece)) continue;
    piece._wind = Math.min(1, (piece._wind || 0) + dt / 3);
    piece._turn = (piece._turn || 0) + piece._wind * lerp(0.4, 1.3, walk) * dt;
  }
  if (drag) aim();
  if (papers.form && t - papers.used > 4000) newPapers();
  return Boolean(
    travels || films || t - filmGone < 500 || glide || roaming || drag || flights.length || spots || landing || landMoving || flowing || coming || going || hanging || held || (stand > 0 && (!strolls() || stand < 1)) || stamps.length || puffs.length || party || pour
    || (replay && !replay.done) || walking || (walk > 0 && !strolls()) || whole !== all || dusk !== evening || spared !== spares || greeted !== greets || handMoves() || (offer && offer.k < 1) || shows || said || meeting
    || (label && t - label.at < 200) || t - wet.at < 1900,
  );
}

function frame(at) {
  asked = 0;
  if (Phone.away || reel) return;
  if (Voyage.covers) { // the page with the islands lies over all: nothing moves but the clouds that come over it
    if (!crossing) return;
    const dt = Math.min(0.05, (now() - last) / 1000);
    last = now();
    try { if (!crossOver()) moveCrossing(dt); } finally { last = now(); asked ||= requestAnimationFrame(frame); }
    return;
  }
  if (calm && at - beat < 28) { asked = requestAnimationFrame(frame); return; }
  beat = at;
  const t = now();
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  let busy = true;
  try {
    if (t - seenAt > 2000) { seenAt = t; if (pale()) makePictures(); }
    if ((alone || greeted === 1) && !busyLast && !readyCard()) readyNear();
    if (crossOver()) last = now(); // it takes a while to make the other land
    busy = update(t, dt);
    if (!busy) { sharpen(); coarsen(); }
    draw(t);
    busyLast = busy;
    drawn += 1;
  } finally { // a fault in one picture does not stop the next
    calm = !busy;
    asked ||= requestAnimationFrame(frame);
  }
}

// ---------------------------------------------------------------- start

// A phone that is short of memory closes the graphics process of its browser: all that was drawn here is blank then. One picture is
// the witness, looked at every two seconds.
const witness = make(300, 300);
let seenAt = 0;
const pale = () => witness[1].getImageData(9, 9, 1, 1).data[3] === 0;

const landCopies = [];

// All that this page draws once and keeps.
function makePictures() {
  nearby.clear();
  witness[1].fillRect(0, 0, 300, 300);
  owned().forEach(dry);
  for (const [id, face] of Object.entries(cardFaces)) { free(face.canvas); delete cardFaces[id]; }
  for (const id of Object.keys(wetImages)) { free(wetImages[id]); delete wetImages[id]; }
  puffArt = blotArt = null;
  free(...rims.values());
  rims.clear();
  Legs.prepare({ make, leg: IMG.leg, boot: IMG.boot, front: IMG['boot-front'] });
  // Safari soon forgets what it has decoded of a picture that is not drawn, and a finger that comes over a free place would feel all of these
  // come back: the land is made from copies.
  free(...landCopies.splice(0));
  const copy = (image) => { const [c, g] = make(image.width, image.height); g.drawImage(image, 0, 0); landCopies.push(c); return c; };
  const loaded = (item) => ({ ...item, image: copy(IMG[item.name]) });
  const { lawn, parts } = window.ISLE_ASSETS[worn]?.land ?? window.ASSETS.land;
  landArt = Land.prepare({ lawn: loaded(lawn), parts: parts.map(loaded), ...window.LANDS[worn] }, (w, h) => { const [image, g] = make(w, h); return { image, ctx: g }; });
  makeMasks();
  settled = { key: '', form: null }; // it was made of the parts before
  resize();
}

// What lines the brook: on the first island it is traced in its pond, the others have stones and grass of their own. And how their water looks.
function banksOf() {
  const parts = window.ISLE_ASSETS[worn]?.land?.parts ?? [];
  const some = (group) => parts.filter((part) => part.group === group).map(({ name }) => IMG[name]);
  return { stones: some('stone'), tufts: some('tuft'), look: window.LANDS[worn]?.water };
}

// What the phone keeps for itself above and below, and how large its text is. The app learns the first a moment after the page has opened.
function measure() {
  const { paddingTop, paddingBottom } = getComputedStyle(document.getElementById('safe'));
  const { fontSize } = getComputedStyle(document.getElementById('letters'));
  return { top: parseFloat(paddingTop) || 0, bottom: parseFloat(paddingBottom) || 0, size: clamp(parseFloat(fontSize) / 17, 1, 1.35) || 1 };
}

function resize() {
  if (reel?.on) return; // it has a measure of its own, whatever the phone does meanwhile
  if (reel) reel.on = true;
  dpr = reel ? reel.dpr : Math.min(window.devicePixelRatio || 1, 3);
  width = reel ? REEL.width : canvas.clientWidth;
  height = reel ? REEL.height : canvas.clientHeight;
  const { top, bottom, size } = reel ? { top: REEL.top, bottom: 0, size: 1 } : measure();
  safe = { top, bottom };
  large = size;
  if (!reel) { // the buttons stay where the phone has room for them
    Menu.dress('top', `${top}px`);
    Menu.dress('bottom', `${bottom}px`);
    Menu.dress('large', size);
  }
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  Air.prepare({ width, height, top: safe.top, dpr, images: IMG, make });
  Water.prepare({ make, dpr, pond: artOf(KIND.pond), fall: { ...window.ASSETS.fall, image: IMG.fall }, ...banksOf() });
  buildBank();
  meeting = null;
  const to = alone?.near ? besideIt() : fit([...S.pieces, ...framed]);
  roam = null;
  if (glide) glide.to = to; else cam = to;
  buildGround();
  wake();
}

// The name of the game hangs in the sky while the pictures come, and a moment longer while the island arrives from far off.
const title = document.getElementById('title');
let isSeen = false; // something of it is seen
let seenSince = Infinity;
const there = () => { isSeen = true; seenSince = now(); Phone.tell({ type: 'there' }); }; // the app shows the page: until then its launch picture is seen
let arrived = false;

// The app says what is to be seen as soon as the page listens, and shows the page when a picture of that is there. Answers true that once.
let summoned = !Phone.shell;
function hearFirst() {
  if (summoned) return false;
  summoned = true;
  if (arrived) requestAnimationFrame(() => requestAnimationFrame(there));
  return true;
}

// In the app the island is there long before it is entered: its name does not hang over the wait, it greets whoever comes for the first time.
let known = false;
if (Phone.shell) {
  title.classList.add('gone');
  document.body.classList.add('shell');
}
function greet() {
  if (known) return;
  known = true;
  title.classList.remove('gone');
  setTimeout(() => title.classList.add('gone'), 1900);
}

function arrive() {
  if (!quiet.matches && !alone) {
    const [x, y] = [width / 2, handTop() * 0.6];
    const far = (v, middle) => middle + (v - middle) * 0.5;
    glide = { from: { z: cam.z * 0.5, x: far(cam.x, x), y: far(cam.y, y) }, to: cam, at: Infinity, ms: 1600 };
    cam = glide.from;
  }
  // The first picture takes a while to come out of the graphics chip. One point of it is read, which waits for it; then it is time.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try { ctx.getImageData(0, 0, 1, 1); } catch { /* a page in a closed frame may not read its own picture */ }
    if (glide?.at === Infinity) glide.at = now();
    arrived = true;
    setTimeout(() => {
      title.classList.add('gone');
      sendPictures(700, () => alone || Phone.away); // when nothing flies in any more
    }, quiet.matches ? 1600 : 2600);
    if (summoned) there();
  }));
}

function start() {
  lookOut();
  last = now();
  wear(isleOf(S));
  makePictures();
  arrive();
  window.addEventListener('resize', resize);
  const watch = new ResizeObserver(() => { const { top, bottom, size } = measure(); if (top !== safe.top || bottom !== safe.bottom || size !== large) resize(); });
  for (const id of ['safe', 'letters']) watch.observe(document.getElementById(id), { box: 'border-box' });
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  // On the canvas only: a touch that is stopped here never becomes the click of a button.
  for (const type of ['touchstart', 'touchmove']) canvas.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  for (const type of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); save(); } else { last = now(); lookOut(); wake(); } });
  Menu.begins();
  if (Phone.away) sendPictures(0, () => Phone.away); // left while it was still coming: there is no opening to wait for
  // For the test scripts: where things are on screen.
  window.bream = {
    get state() { return S; },
    get drawn() { return drawn; },
    place: (x, y) => toScreen(worldOf({ x, y })),
    card: (i) => cardRect(i),
    walk: walkButton,
    // Where a place will be once a drag has made room for the free ones; `from` is the piece being moved.
    during: (x, y, from) => {
      const moving = from && pieceAt({ x: from[0], y: from[1] });
      const c = fit([...S.pieces, ...freePlaces(S.pieces.filter((p) => p !== moving))]);
      const w = worldOf({ x, y });
      return [Math.round(w.x * c.z + c.x), Math.round(w.y * c.z + c.y)];
    },
  };
}

const wanted = ['icon-steps', 'place-ink', 'fall', ...window.ASSETS.air, window.ASSETS.land.lawn.name, ...window.ASSETS.land.parts.map((part) => part.name),
  ...window.ASSETS.sprites, ...Object.keys(window.ASSETS.people), ...window.ISLES.map(({ id }) => `isle-${id}`), ...KINDS.filter((k) => !k.isle || k.isle === 'home').flatMap((k) => [k.art, `${k.art}-ink`, ...(k.sails ? [`${k.art}-body`, 'sails'] : []), ...(k.lit ? [`${k.art}-lit`] : [])])];

// A picture that does not come is asked for again, twice by itself, then whenever the page is touched.
const again = document.getElementById('again');
const absent = new Set();
again.addEventListener('click', () => { again.hidden = true; for (const ask of absent) ask(); absent.clear(); });
const fetchPicture = (name) => new Promise((done, failed) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = failed;
  // In the build for a browser the pictures come in a few scripts: tools/studio/web.mjs.
  if (window.PACKED) window.PACKED(name).then((source) => { image.src = source; }, failed);
  else image.src = `assets/${name}.webp`;
});
const picture = (name, into = IMG, file = name) => new Promise((done) => {
  let tries = 0;
  const ask = () => fetchPicture(file).then((image) => { into[name] = image; done(); }, () => {
    tries += 1;
    if (tries % 3) { setTimeout(ask, 700 * tries); return; }
    absent.add(ask);
    again.hidden = false;
    there();
  });
  ask();
});
// The island one is on may be another than the first: its pictures come with the rest.
const began = isleOf(S);
const beganWith = began === 'home' ? [] : window.ISLE_ART[began] || [];
if (began !== 'home') ready[began] = {};
let loadedNow = 0;
const oneMore = () => { loadedNow += 1; document.getElementById('bar').style.setProperty('--come', loadedNow / (wanted.length + beganWith.length + 1)); };
Promise.all([window.LETTERS.ready.then(oneMore), ...wanted.map((name) => picture(name).then(oneMore)), ...beganWith.map((name) => picture(name, ready[began], `${began}/${name}`).then(oneMore))]).then(start).catch((error) => { // the island cannot be made: a touch opens the page anew
  console.error(error);
  again.addEventListener('click', Phone.restart);
  again.hidden = false;
  there();
});
