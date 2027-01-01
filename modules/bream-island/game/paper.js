// What lies over the island on paper: words in bubbles, the hand of cards, the steps that wait, the button that walks, the stamp on a painted drawing.
// The menu and the paper that asks for Apple Health are in menu.js.
'use strict';

const HINT = '#F9E6B5'; // yellow paper: something to do
let large = 1; // the phone's text size against the usual one, 1 to 1.35

// Adds a rounded box to the path.
function box(g, x, y, w, h, r) {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const round = (g, ...where) => { g.beginPath(); box(g, ...where); };

// The paper things take a lighter shade of the evening than the island, so they stay easy to read: as a colour, or laid over a picture.
const DIM = [236, 210, 196];
const tone = (hex) => `rgb(${DIM.map((v, i) => Math.round(parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) * lerp(1, v / 255, dusk))).join()})`;
function shade(x, y, w, h, r, colour = `rgb(${DIM})`) {
  if (dusk <= 0) return;
  const alpha = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = alpha * dusk;
  ctx.fillStyle = colour;
  round(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
}

// Cream paper, ink outline, hard ink shadow.
function paper(g, x, y, w, h, r, fill, shadow = 3.5) {
  g.fillStyle = INK;
  round(g, x, y + shadow, w, h, r);
  g.fill();
  g.fillStyle = fill;
  round(g, x, y, w, h, r);
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = INK;
  g.stroke();
}

function words(g, text, x, y, size, colour = INK, align = 'center') {
  g.font = `${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = colour;
  g.fillText(text, x, y + size * window.LETTERS.drop);
}

const textWidth = (text, size) => { ctx.font = `${size}px ${FONT}`; return ctx.measureText(text).width; };

// A paper with a number is as wide as that many figures can get, so it does not tremble while the number counts.
let widest = ''; // the widest figure of this lettering
const roomFor = (text, size) => textWidth(text.replace(/\d/g, widest ||= [...'0123456789'].sort((a, b) => textWidth(b, 100) - textWidth(a, 100))[0]), size);

const bubbleWide = (text, room = textWidth) => room(text, 16 * large) + 28;

// The tail grows out of the paper and covers its line.
function tail(at, edge, tip, colour, left, w) {
  const x = clamp(at, left + 24, left + w - 24);
  ctx.beginPath();
  ctx.moveTo(x - 7.5, edge); ctx.lineTo(x, tip); ctx.lineTo(x + 7.5, edge);
  ctx.fillStyle = colour; ctx.fill();
  ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
}

// A little paper whose tail ends at (x, tip): below it, or above it when it hangs under something. aside: what stays free at the right edge;
// where the words would be too wide for the rest, they are smaller.
function bubble(text, x, tip, { fill = PAPER, alpha = 1, under = false, room = textWidth, aside = 12 } = {}) {
  if (alpha <= 0) return;
  const most = width - 12 - aside;
  const wide = bubbleWide(text, room);
  const size = 16 * large * Math.min(1, (most - 28) / (wide - 28));
  const h = Math.round(2 * size);
  const w = Math.min(wide, most);
  const left = clamp(x - w / 2, 12, width - w - aside);
  const top = under ? tip + 9 : tip - h - 9;
  const edge = under ? top + 1.6 : top + h - 1.6;
  const old = ctx.globalAlpha;
  ctx.globalAlpha = old * alpha;
  paper(ctx, left, top, w, h, 16, tone(fill));
  tail(x, edge, tip, tone(fill), left, w);
  words(ctx, text, left + w / 2, top + h / 2, size);
  ctx.globalAlpha = old;
}
const hint = (text, x, tip, more) => bubble(text, x, tip, { fill: HINT, ...more });

// Comes within 0.18 s and goes again before `ms` are over.
const passing = (since, ms) => clamp(since / 180) * clamp((ms - since) / 240);

// ---------------------------------------------------------------- the hand of cards

const cards = window.PIECES.map(() => ({ out: 0, press: 0, faint: null })); // how far each is gone, for its drawing is under way, how far pressed, and how pale, for it has to wait: 0 to 1
let shows = null; // the card that was tapped shows what to do with it: { card, at }
let cycle = null; // since when the first card may show it by itself

function cardSize() {
  const w = CARDS.length > 4 ? Math.min(92, (width - 12 - 4 * 8) / 4.35) : Math.min(88, (width - 24 - 3 * 8) / 4);
  return { w, h: 108 };
}

// The sorts that are in this hand: { name, from: its first card, to }. Between two of them is more air.
const SORT_GAP = 10;
let sorted = { of: null, list: [] };
function sorts() {
  if (sorted.of !== CARDS) {
    const list = [];
    CARDS.forEach(({ id }, i) => {
      const { name } = window.SORTS[window.sortOf(id)];
      if (list.at(-1)?.name === name) list.at(-1).to = i; else list.push({ name, from: i, to: i });
    });
    sorted = { of: CARDS, list };
  }
  return sorted.list;
}
const handWide = () => CARDS.length * cardSize().w + (CARDS.length - 1) * 8 + (sorts().length - 1) * SORT_GAP;
const handRoom = () => Math.max(0, handWide() - (width - 24));

function cardRect(i) {
  const { w, h } = cardSize();
  const total = handWide();
  const x0 = total <= width - 24 ? (width - total) / 2 : 12 - hand.scroll;
  return { x: x0 + i * (w + 8) + sorts().findIndex(({ to }) => i <= to) * SORT_GAP, y: height - safe.bottom - h - 12, w, h };
}

// The sorts stand over the cards as small papers: one that is touched brings its cards.
let picked = null; // the one that was touched, until the cards are moved by hand
function tabs() {
  const list = sorts();
  if (list.length < 2) return [];
  const wide = (size) => list.map(({ name }) => textWidth(name, size) + size * 1.35);
  const sum = (size) => wide(size).reduce((all, one) => all + one, 0);
  const room = width - 24 - (list.length - 1) * 5;
  const most = 14 * Math.min(large, 1.25);
  const size = Math.min(most, (most * room) / sum(most));
  const w = wide(size);
  let x = (width - sum(size) - (list.length - 1) * 5) / 2;
  return list.map((sort, i) => { const at = x; x += w[i] + 5; return { sort, x: at, y: cardsTop() - 31, w: w[i], h: 28, size }; });
}
const tabAt = (p) => (p.y < handTop() - 4 || p.y >= cardsTop() - 1 ? null : tabs().find(({ x, w }) => p.x >= x - 3 && p.x <= x + w + 3)?.sort ?? null);
function pickTab(sort) {
  picked = sort;
  hush(); // what was said of a card goes with it
  const first = cardRect(sort.from);
  hand.back = null;
  const end = clamp(hand.scroll + first.x - 12, 0, handRoom());
  Object.assign(hand, { speed: 0, back: { end, off: hand.scroll - end, speed: 0, at: now() } });
  Phone.feel('selection');
}
// Which one is in front: the one that was touched, else that of the first card that is more than half to be seen; at the end, the last.
function frontSort() {
  const list = sorts();
  if (picked && list.includes(picked)) return picked;
  if (handRoom() && hand.scroll >= handRoom() - 2) return list.at(-1);
  return list.find(({ to }) => { const r = cardRect(to); return r.x + r.w / 2 > 12; }) ?? list.at(-1);
}
function drawTabs(low) {
  const front = frontSort();
  for (const { sort, x, y, w, h, size } of tabs()) {
    const at = y + low;
    paper(ctx, x, at, w, h, 12, tone(sort === front ? '#F3B04F' : PAPER));
    words(ctx, sort.name, x + w / 2, at + h / 2 + 0.5, size, tone(INK));
  }
}

const cardFaces = {};
function padlock(g, x, y, size) {
  g.save();
  g.translate(x, y);
  g.scale(size / 20, size / 20);
  g.lineWidth = 2.6;
  g.strokeStyle = INK;
  g.beginPath();
  g.arc(0, -3, 4.6, Math.PI, 0);
  g.lineTo(4.6, 1);
  g.moveTo(-4.6, 1);
  g.lineTo(-4.6, -3);
  g.stroke();
  round(g, -7.5, -1, 15, 11, 3);
  g.fillStyle = '#F3B04F';
  g.fill();
  g.stroke();
  g.restore();
}
const bootsOf = ({ steps }) => (steps > 4500 ? 3 : steps > 2000 ? 2 : 1); // what it takes, where no number stands
// A card is kept as a picture. It shows the painting, which is what the walking will bring.
function cardFace(card) {
  const stored = storedFor(card.id); // what is on the shelf lies on its card, as large as it was
  const kind = stored.length ? KIND[stored.at(-1).id] : card;
  const { w, h } = cardSize();
  const size = 16 * Math.min(large, 1.15);
  const lock = lockOf(card.id);
  const key = `${w} ${dpr} ${size} ${figures} ${figures ? lock : lock > 0} ${stored.length && `${stored.length} ${kind.id}`}`;
  let face = cardFaces[card.id];
  if (face?.key === key) return face;
  const [c, g] = make((w + 6) * dpr, (h + 10) * dpr);
  g.scale(dpr, dpr);
  g.translate(3, 2);
  paper(g, 0, 0, w, h, 16, stored.length ? HINT : PAPER);
  const well = { x: 6, y: 6, w: w - 12, h: h - 36 };
  g.imageSmoothingQuality = 'high';
  g.save();
  round(g, well.x, well.y, well.w, well.h, 10);
  g.clip();
  const ground = IMG['card-ground'];
  const cut = Math.min(ground.width / well.w, ground.height / well.h); // of the square meadow, more of the sky left out than of the grass
  g.drawImage(ground, (ground.width - well.w * cut) / 2, (ground.height - well.h * cut) * 0.75, well.w * cut, well.h * cut, well.x, well.y, well.w, well.h);
  g.restore();
  round(g, well.x, well.y, well.w, well.h, 10);
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(58,39,24,0.55)';
  g.stroke();
  g.save();
  // As large as it can be, standing on that lawn; its top may reach over the frame. Small things are drawn larger than they are.
  const [bx, by, bw, bh] = kind.box;
  const side = Math.min((well.w - 3) / bw, (well.h + 1) / bh, Math.max(well.w * 1.9, (0.8 * well.w) / Math.max(bw, bh)));
  g.beginPath();
  g.rect(well.x + 1, 2, well.w - 2, well.y + well.h - 3);
  g.clip();
  if (lock) g.globalAlpha = 0.55;
  const [image, x, y, wide, high] = artOf(kind, lock ? '-ink' : '');
  g.drawImage(image, well.x + well.w / 2 - (bx + bw / 2 - x) * side, well.y + well.h - 4 - (by + bh - y) * side, wide * side, high * side);
  g.restore();
  // What it takes to paint it: so many steps, or one to three pairs of boots.
  g.translate(w / 2, h - 16);
  if (stored.length) {
    const text = stored.length > 1 ? `${stored.length} rangés` : 'Rangé';
    g.font = `${size}px ${FONT}`;
    const small = Math.min(1, (w - 24) / g.measureText(text).width);
    g.scale(small, small);
    words(g, text, 0, 0, size);
  } else if (lock) { // closed: so many drawings are still to be painted
    const text = figures ? `Encore ${lock}` : 'Plus tard';
    g.font = `${size}px ${FONT}`;
    const wide = g.measureText(text).width + 20;
    g.scale(Math.min(1, (w - 13) / wide), Math.min(1, (w - 13) / wide));
    padlock(g, -wide / 2 + 7, -1, 17);
    words(g, text, -wide / 2 + 20, 0, size, INK, 'left');
  } else if (figures) {
    const text = count(kind.steps);
    g.font = `${size}px ${FONT}`;
    const wide = g.measureText(text).width + 25;
    g.scale(Math.min(1, (w - 11) / wide), Math.min(1, (w - 11) / wide)); // on the narrowest phones
    g.drawImage(IMG['icon-steps'], -wide / 2 - 1, -12, 23, 23);
    words(g, text, -wide / 2 + 25, 0, size, INK, 'left');
  } else {
    const pairs = bootsOf(kind);
    const apart = Math.min(24, (w - 31) / 2);
    for (let i = 0; i < pairs; i += 1) g.drawImage(IMG['icon-steps'], (i - (pairs - 1) / 2) * apart - 11.5, -12, 23, 23);
  }
  free(face?.canvas);
  face = { key, canvas: c };
  cardFaces[card.id] = face;
  return face;
}

// Beyond its ends the hand follows the finger less and less.
function pulled(scroll) {
  const end = clamp(scroll, 0, handRoom());
  const over = Math.abs(scroll - end);
  return end + (Math.sign(scroll - end) * over * 402 * 0.55) / (402 + 0.55 * over);
}

// The other way round: how far the finger has pulled when the hand is seen there.
function stretched(scroll) {
  const end = clamp(scroll, 0, handRoom());
  const over = Math.abs(scroll - end);
  return end + (Math.sign(scroll - end) * over * 402) / (0.55 * (402 - over));
}

// A tapped card shows what to do with it, whole.
function tapCard(card) {
  if (refused(card)) return;
  shows = { card, at: now() + (roam ? ROAM.back : 0) }; // from near one would not see where it goes: first the whole island
  endRoam();
  showCard(card);
}

// One that cannot be taken says why: a closed one what opens it; any other, that the drawing which is being painted comes first, and that one hops.
// True when it is so.
function refused(card) {
  const { id } = CARDS[card];
  const left = lockOf(id);
  if (!left && !mustWait(id)) return false;
  endRoam();
  showCard(card);
  Phone.feel('selection');
  if (!left) drawings()[0]._poke = now();
  const why = !left ? 'Un dessin à la fois' : figures ? `Encore ${left} dessin${left > 1 ? 's' : ''} à peindre` : 'Peins encore un peu pour l’ouvrir';
  say(why, 2400, () => { const r = cardRect(card); return { x: r.x + r.w / 2, y: r.y + 1 }; });
  said.card = true;
  return true;
}

function showCard(card) {
  const r = cardRect(card);
  const off = Math.min(0, r.x - 12) + Math.max(0, r.x + r.w - (width - 12));
  if (off) hand.back = { end: clamp(hand.scroll + off, 0, handRoom()), off: -off, speed: 0, at: now() };
}

function moveHand(t, dt) {
  CARDS.forEach(({ id }, i) => {
    const card = cards[i];
    const out = (drag?.kind === 'card' && drag.card === id) || flights.some((f) => !f.piece && f.card === id);
    card.out = clamp(card.out + (out ? dt / 0.08 : -dt / 0.12));
    card.press = clamp(card.press + (touch?.mode === 'card' && touch.card === i ? dt / 0.1 : -dt / 0.15));
    const waits = Number(mustWait(id));
    card.faint = clamp((card.faint ?? waits) + (waits ? dt : -dt) / 0.3);
  });
  if (touch?.mode === 'scroll') picked = null;
  if (touch?.mode === 'card' || touch?.mode === 'scroll') return;
  // It rolls on after the finger, slower and slower; past its end it comes back like a spring.
  const { back } = hand;
  if (back) {
    const s = (t - back.at) / 1000;
    const off = spring(back.off, back.speed, s);
    hand.scroll = back.end + off;
    if (s > 0.6 || (s > 0.1 && Math.abs(off) < 0.4)) Object.assign(hand, { scroll: back.end, back: null });
    return;
  }
  hand.scroll += hand.speed * dt;
  hand.speed *= 0.998 ** (dt * 1000);
  if (Math.abs(hand.speed) < 20) hand.speed = 0;
  const end = clamp(hand.scroll, 0, handRoom());
  if (end !== hand.scroll) Object.assign(hand, { back: { end, off: hand.scroll - end, speed: hand.speed, at: t }, speed: 0 });
}
const handMoves = () => Boolean(hand.speed || hand.back) || cards.some((card) => card.out % 1 || card.press % 1 || card.faint % 1);

// What a card is for, shown by the card itself: it hops, and its drawing goes to a free place. The first one does it every three seconds until a
// drawing has been placed by hand, any other when it is tapped. { card, since: ms, once } or null.
function demo(t) {
  if (drag || spots || flights.length || glide || roam || party || meeting || greeted < 1 || (S.hints.laid && said)) { cycle = null; return null; }
  cycle ??= t;
  if (shows && t - shows.at < 2300) return { card: shows.card, since: t - shows.at, once: true };
  shows = null;
  return !unlearned() || hand.scroll > 4 || mustWait(CARDS[0].id) ? null : { card: 0, since: (t - cycle) % 3000 };
}

const DEMO = { from: 350, ms: 1900 }; // when its drawing goes, and how long that is to be seen
function hopOf({ since, once }) {
  if (quiet.matches) return 0;
  if (once) return -12 * Math.sin(Math.PI * clamp(since / 450));
  const k = since / 650;
  return k > 1 ? 0 : -Math.abs(Math.sin(k * 2 * Math.PI)) * (k < 0.5 ? 12 : 5);
}

function drawDemo({ card, since, once }, t) {
  const r = cardRect(card);
  const k = (since - DEMO.from) / DEMO.ms;
  const [cell] = freePlaces(S.pieces).sort((a, b) => Math.abs(toScreen(worldOf(a)).x - width / 2) - Math.abs(toScreen(worldOf(b)).x - width / 2));
  if (cell && k > 0 && k < 1) {
    const there = toScreen(worldOf(cell));
    const go = ease(clamp(k / 0.55));
    const fade = 0.75 * clamp((1 - k) * 4);
    ctx.globalAlpha = fade * clamp(k * 4 - 1);
    drawPiece(ctx, [paperOf(cell), 0, 0, 1, 1], there.x, there.y, cam.z * SHEET);
    ctx.globalAlpha = fade * clamp(k * 6);
    drawPiece(ctx, inkOf(CARDS[card].id), lerp(r.x + r.w / 2, there.x, go), lerp(r.y + 48, there.y - 14 * cam.z, go) - Math.sin(go * Math.PI) * 20, lerp(0.38, cam.z, go));
    ctx.globalAlpha = 1;
  }
  // The words step back while the drawing is on its way.
  const says = once ? passing(since, 1400) : 1 - clamp(k * 8) * clamp((1 - k) * 6);
  hint(cell ? 'Glisse-moi' : 'L’île est pleine', r.x + r.w / 2, r.y + 1 + hopOf({ since, once }), { alpha: says });
}

// While nobody sees them the cards are made ready, one in a picture, so that none is made while the hand comes up.
function readyCard() {
  const next = CARDS.find((kind) => !cardFaces[kind.id]);
  if (next) cardFace(next);
  return Boolean(next);
}

// low: how much of it is still below the screen.
function drawHand(t, low = 0) {
  const show = low ? null : demo(t);
  CARDS.forEach((kind, i) => {
    const r = cardRect(i);
    if (r.x > width || r.x + r.w < 0) return;
    const { w, h } = r;
    const { out, press, faint } = cards[i];
    const face = cardFace(kind).canvas;
    const k = 1 - 0.04 * ease(press);
    ctx.save();
    ctx.globalAlpha = 1 - 0.55 * out;
    ctx.translate(r.x + w / 2, r.y + h / 2 + 2 * press + (show?.card === i ? hopOf(show) : 0) + low * (height - handTop()));
    ctx.scale(k, k);
    ctx.drawImage(face, -w / 2 - 3, -h / 2 - 2, face.width / dpr, face.height / dpr);
    if (faint) {
      round(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 15);
      ctx.fillStyle = `rgba(255,246,227,${0.46 * faint})`;
      ctx.fill();
    }
    shade(-w / 2, -h / 2, w, h + 3, 16);
    shade(-w / 2 + 6, -h / 2 + 6, w - 12, h - 36, 10, 'rgb(215,205,225)'); // in the picture it is evening too
    ctx.restore();
  });
  drawTabs(low * (height - handTop()));
  if (show) drawDemo(show, t);
}

// ---------------------------------------------------------------- the button that walks

const byFinger = () => shown === 'big' || !Phone.inApp || Boolean(S.finger);
const walkButton = () => ({ x: width - 49, y: handTop() - 48, r: 37 });
// It is there only when it does something: a drawing waits for steps, or some have been walked.
const walkShows = () => greeted > 0 && byFinger() && (drawings().length > 0 || S.walked > 0);
let walkSince = null; // when it began to appear

function drawWalk(t) {
  if (!walkShows()) { walkSince = null; return; }
  walkSince ??= t;
  const there = clamp((t - walkSince) / 300);
  const b = walkButton();
  const press = walking ? 3 : 0;
  ctx.globalAlpha = there;
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(b.x, b.y + 4, b.r, 0, 7); ctx.fill();
  ctx.fillStyle = tone(walking ? HINT : PAPER);
  ctx.beginPath(); ctx.arc(b.x, b.y + press, b.r, 0, 7); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.drawImage(IMG['icon-steps'], b.x - 20, b.y - 33 + press, 40, 40);
  words(ctx, 'Marcher', b.x, b.y + 14 + press, 13);
  ctx.globalAlpha = 1;
  // Until the first walk: a drawing is waiting, and this button wants holding.
  if (there === 1 && S.walked < 200 && !walking && !pour && !drag && !party && !meeting && drawings().length) hint('Garde appuyé', b.x, b.y - b.r - 5 + (quiet.matches ? 0 : 2.5 * Math.sin(t / 240)));
}

// ---------------------------------------------------------------- the steps that wait

let figures = true; // false: no number stands on the island, as « Sans les nombres » in the app asks when one enters
let spared = 0; // 1: the paper is all there
const SPARE = 'en réserve'; // under the number, smaller, what it is. The steps of this day are on the app's first screen, not here
const SMALL = 0.66; // of the number's size
const pillSize = () => 18 * large;
// Every step is shown, as the app beside the island does: what is spare rounded down, what is missing up, so that they add up.
const HAIR = 1e-6; // paint is poured in parts of a step: this much off a whole one is that one
// Steps that no drawing needs. What one will take is off as soon as it is placed, as something that is paid: while it is painted this stands still.
const spare = () => Math.max(0, Math.floor(S.bank - owing() + HAIR));
let spareText = '0';
const spareWords = () => `${spareText} pas`;
const sparePill = () => {
  const size = pillSize();
  return { x: 12, y: safe.top + 12, w: Math.max(roomFor(spareWords(), size), textWidth(SPARE, size * SMALL)) + 61, h: Math.round(size * (1 + SMALL) + 16) };
};

function drawCounter() {
  if (spared <= 0) return;
  const p = sparePill();
  const size = pillSize();
  ctx.globalAlpha = spared;
  paper(ctx, p.x, p.y, p.w, p.h, 18, tone(PAPER));
  ctx.drawImage(IMG['icon-steps'], p.x + 10, p.y + p.h / 2 - 15, 30, 30); // the sign of the prices on the cards: it is paid from here
  words(ctx, spareWords(), p.x + 45, p.y + p.h / 2 - 0.37 * size, size, INK, 'left');
  words(ctx, SPARE, p.x + 45, p.y + p.h / 2 + 0.52 * size, size * SMALL, tone('#7A5D40'), 'left');
  ctx.globalAlpha = 1;
}

// In the app the buttons with the moon and the islands are at the right edge there: a paper as high as those stays beside them.
const asideAt = (top) => (Phone.shell && top < safe.top + (shown === 'own' ? 166 : 112) ? 62 : 12);

// ---------------------------------------------------------------- one thing said in passing

let said = null; // { text, at, ms, where: () => { x, y, under } }
function say(text, ms, where, wait = 0) { said = { text, at: now() + wait, ms, where }; }
function hush() { if (said) said.ms = Math.min(said.ms, now() - said.at + 200); } // it goes softly
function drawSaid(t) {
  if (!said) return;
  if (t - said.at > said.ms || drag) { said = null; return; }
  const { x, y, under } = said.where();
  hint(said.text, x, y, { alpha: passing(t - said.at, said.ms), under });
}

// What someone says who was touched: the name, and under it the words, in as many lines as they need.
function linesOf(text, size, most) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (textWidth(longer, size) <= most) lines[lines.length - 1] = longer; else lines.push(word);
  }
  return lines;
}

function drawMeeting(t) {
  if (!meeting?.says) return;
  const { piece, name, says, at, ms, near } = meeting;
  const wait = near || quiet.matches ? 0 : 260; // the camera is on its way first
  const alpha = clamp((t - at - wait) / 180) * clamp((ms - (t - at)) / 200);
  const feet = feetOf(piece, name);
  if (alpha <= 0 || !feet) return;
  const [size, small] = [17 * large, 13 * large];
  const lines = linesOf(says, size, Math.min(width - 60, 270 * large));
  const w = Math.max(textWidth(window.PEOPLE[name].name, small), ...lines.map((line) => textWidth(line, size))) + 32;
  const h = Math.round(small * 1.35 + lines.length * size * 1.25 + 22);
  const stands = standing(piece, t);
  const x = clamp(stands.x + feet.x * cam.z, 34, width - 34);
  const tip = clamp(stands.y + (feet.y - window.PEOPLE[name].high) * cam.z - 6, safe.top + 80 + h, handTop());
  const left = clamp(x - w / 2, 12, width - 12 - w);
  const top = tip - 10 - h;
  ctx.globalAlpha = alpha;
  paper(ctx, left, top, w, h, 18, tone(PAPER));
  tail(x, top + h - 1.6, tip, tone(PAPER), left, w);
  words(ctx, window.PEOPLE[name].name, left + w / 2, top + 11 + small * 0.6, small, tone('#A44A30'));
  lines.forEach((line, i) => words(ctx, line, left + w / 2, top + 13 + small * 1.35 + size * 1.25 * (i + 0.5), size));
  ctx.globalAlpha = 1;
}

// While a drawing that can be made larger has the view, a button over the cards does that, with what it takes: so one chooses which, and it goes
// while others of its kind are put away, which its card would bring back first. Pale while another drawing waits for its steps.
const mayGrow = () => (shown === 'own' && !film && meeting && !meeting.left && S.pieces.includes(meeting.piece) && finished(meeting.piece) ? upgradeOf(meeting.piece.id) : undefined);
const GROWS = 'Améliorer';
function growButton(kind) {
  const size = 17 * Math.min(large, 1.3);
  const price = figures ? count(kind.steps) : '';
  const boots = figures ? 1 : bootsOf(kind);
  const icon = 1.5 * size;
  const w = textWidth(GROWS, size) + 0.6 * size + boots * icon + (figures ? 0.25 * size + textWidth(price, size) : 0) + 2.2 * size;
  const h = Math.round(2.75 * size);
  const right = walkShows() ? walkButton().x - walkButton().r - 8 : width - 12; // beside the button that walks
  const k = Math.min(1, (right - 12) / w);
  return { x: clamp((width - w * k) / 2, 12, right - w * k), y: handTop() - Menu.room() - 16 - h * k, w: w * k, h: h * k, size: size * k, icon: icon * k, price, boots };
}
const growAt = (p) => { const kind = mayGrow(); if (!kind) return false; const { x, y, w, h } = growButton(kind); return p.x >= x - 6 && p.x <= x + w + 6 && p.y >= y - 8 && p.y <= y + h + 8; };
let offer = null; // { kind, k: how much of it is there, 0 to 1, press }
function moveGrow(dt) {
  const kind = mayGrow();
  if (kind) offer = { k: 0, press: 0, ...offer, kind };
  if (!offer) return;
  offer.k = quiet.matches ? Number(Boolean(kind)) : clamp(offer.k + (kind ? (now() - meeting.at > (meeting.near ? 0 : 320) ? dt : 0) : -dt) / 0.18);
  offer.press = clamp(offer.press + (touch?.mode === 'grow' ? dt / 0.08 : -dt / 0.12));
  if (!kind && !offer.k) offer = null;
}
function drawGrow() {
  if (!offer?.k) return;
  const { kind, k, press } = offer;
  const { x, y, w, h, size, icon, price, boots } = growButton(kind);
  const pale = waits();
  ctx.save();
  ctx.globalAlpha = k;
  ctx.translate(x + w / 2, y + h / 2 + 10 * (1 - ease(k)) + 2 * press);
  ctx.scale(1 - 0.03 * press, 1 - 0.03 * press);
  paper(ctx, -w / 2, -h / 2, w, h, h / 2, tone(pale ? HINT : '#F3B04F'), 4 - 2 * press);
  ctx.globalAlpha = k * (pale ? 0.55 : 1);
  let at = -w / 2 + 1.1 * size;
  words(ctx, GROWS, at, 0, size, INK, 'left');
  at += textWidth(GROWS, size) + 0.6 * size;
  for (let i = 0; i < boots; i += 1) { ctx.drawImage(IMG['icon-steps'], at, -icon / 2, icon, icon); at += icon; }
  if (price) words(ctx, price, at + 0.25 * size, 0, size, INK, 'left');
  ctx.restore();
}

// ---------------------------------------------------------------- at the drawings

const topOf = (piece, at = toScreen(worldOf(piece))) => at.y + (KIND[piece.id].box[1] - MID) * SIDE * cam.z;
const middleOf = (piece, at = toScreen(worldOf(piece))) => at.x + (KIND[piece.id].box[0] + KIND[piece.id].box[2] / 2 - 0.5) * SIDE * cam.z;

// « Encore 1 800 pas » over the drawing that is being painted.
let label = null; // { piece, at: since when }
function drawLabel(t) {
  const next = drawings()[0];
  if (!next || !figures || drag || party || meeting || lifted(next) || landing?.piece === next || greeted <= 0) { label = null; return; }
  if (label?.piece !== next) label = { piece: next, at: t };
  const come = clamp((t - label.at) / 180);
  const left = Math.ceil(KIND[next.id].steps - next.paint - HAIR);
  const tip = clamp(topOf(next) + 1, safe.top + 108, handTop() - 19) + 6 * (1 - ease(come));
  bubble(`Encore\u00a0${count(left)} pas`, middleOf(next), tip, { alpha: come, room: roomFor, aside: asideAt(tip - 32 * large - 9) });
}

// A painted drawing gets its stamp, and who has moved in is named.
const STAMP = 1300;
const WELCOME = [1250, 3700];
function drawStamps(t) {
  for (const { piece, at: since, fresh: newcomers } of stamps) {
    const k = (t - since) / STAMP;
    if (k < 1) {
      const scale = quiet.matches || k >= 0.146 ? 1 : lerp(2.1, 1, ease(k / 0.146));
      ctx.save();
      ctx.translate(clamp(middleOf(piece), 92, width - 92), Math.max(topOf(piece) - 24, safe.top + 96));
      ctx.rotate(-0.12);
      ctx.scale(scale, scale);
      ctx.globalAlpha = clamp(Math.min(k * 9, (1 - k) * 6));
      round(ctx, -76, -29, 152, 58, 12);
      ctx.fillStyle = tone('#FFF6E3');
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = tone('#A44A30');
      ctx.stroke();
      round(ctx, -69.5, -22.5, 139, 45, 8);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      words(ctx, 'Peint\u202f!', 0, 1, 31, tone('#A44A30'));
      ctx.restore();
    }
    const [from, to] = WELCOME;
    if (t - since > from && newcomers.length && !lifted(piece) && !drag) {
      const i = piece.who.indexOf(newcomers[0]);
      const [, u, v] = KIND[piece.id].who[i] || [];
      if (!u) continue;
      const at = standing(piece, t);
      const { high } = window.PEOPLE[newcomers[0]];
      const names = newcomers.map((name, n) => { const says = window.PEOPLE[name].name; return n ? says.replace(/^L(?=[ae] )/, 'l') : says; });
      bubble(`${names.join(' et ')} ${names.length > 1 ? 'emménagent' : 'emménage'}`, at.x + (u - 0.5) * SIDE * cam.z, at.y + ((v - MID) * SIDE - high - 5) * cam.z, { alpha: passing(t - since - from, to - from) });
    }
  }
}
