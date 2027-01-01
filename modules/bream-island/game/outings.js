// The folk of the island go out: now and then one of them follows the worn ways to a neighbour, stays a while and goes home again. Nothing of it is
// saved: whoever opens the island finds everybody at home, as in the picture the app lays before it (portrait.js).
//   moveOutings(t, dt)   what goes on; who is out does not keep the screen busy
//   isOut(piece, name)   then nobody is drawn at home, and the place of `name` is outingOf(piece, name): x, y in the world
//   drawOuting(g, one)   someone on the way, between the pieces from back to front (outsiders())
'use strict';

const OUT = {
  pace: 27, // points a second at zoom 1
  hop: 12, // points from hop to hop
  even: 5, // points between two points of a way
  far: 520, // the longest way
  near: 80, // and the shortest one worth going
  apart: 40, // how far from the neighbour one stops
  stays: [5000, 9000], // ms
  rest: [0.7, 2], // seconds until the next one goes
  first: 2, // and until the first one does
  every: 1.6, // one more is out for so many folk
  guests: 3, // at one neighbour's
  most: [10, 4], // by day, and by lamplight
};

let outings = []; // { piece, name, cell: of the piece, to: the neighbour, path: [x, y] in the world, far: points gone, way: 1 out, -1 home, until: when it goes home, x, y, going: 0 to 1, face: -1 left, 1 right, poke, hail }
let nextOuting = OUT.first; // seconds in which nothing else goes on
let lastOut = '';
const cameBack = new Map(); // name -> when someone was at home at once, because the way or the home was taken away

const outingOf = (piece, name) => outings.find((one) => one.piece === piece && one.name === name);
const isOut = (piece, name) => Boolean(outingOf(piece, name));
// As things between the pieces, for inOrder(). On its own lawn someone stands before what is built there.
const outsiders = () => outings.map((one) => {
  const [across, down] = [one.x / U, Math.max((2 * one.y) / U, one.far < one.yard ? one.piece.x + one.piece.y + 0.01 : 0)];
  return { x: (across + down) / 2, y: (down - across) / 2, outing: one };
});

// The same line in even steps.
function evenly(points) {
  const out = [points[0]];
  let left = OUT.even;
  for (let i = 1; i < points.length; i += 1) {
    let [x, y] = points[i - 1];
    const [u, v] = points[i];
    for (let long = Math.hypot(u - x, (v - y) * 1.5); long >= left; long = Math.hypot(u - x, (v - y) * 1.5)) {
      [x, y] = [lerp(x, u, left / long), lerp(y, v, left / long)];
      out.push([x, y]);
      left = OUT.even;
    }
    left -= Math.hypot(u - x, (v - y) * 1.5);
  }
  return out;
}

// Nobody walks round a corner like a soldier.
const rounded = (points) => points.map((point, i) => {
  const near = Math.min(4, i, points.length - 1 - i);
  const some = points.slice(i - near, i + near + 1);
  return near ? [0, 1].map((k) => some.reduce((sum, one) => sum + one[k], 0) / some.length) : point;
});

// The land as it is now, and whether all of a way is on it.
let landFor = null;
let landIs = '';
function landNow() {
  const land = S.pieces.map(keyOf).sort().join(' ');
  if (land !== landIs) [landIs, landFor] = [land, landOf(S.pieces)];
  return landIs;
}
const onLand = (path) => Boolean(landNow()) && path.every(([x, y]) => landFor.inside(x / U, (2 * y) / U) > 0);

// Who is at home there, to be visited.
const hostsOf = (to) => (to.who || []).filter((name) => !isOut(to, name));

// Every neighbour that the worn ways lead to from here: { to, path }. The ways are those of Land.ways(): one from each piece to a corner of its
// place, and those round the places, from corner to corner.
function neighboursOf(piece, name) {
  const open = lanes.filter((lane) => lane.k >= 1 && lane.points.length > 1);
  const mine = open.find((lane) => lane.key === keyOf(piece));
  if (!mine) return [];
  const corner = ([x, y]) => `${Math.round(x)},${Math.round(y)}`;
  const reached = new Map([[corner(mine.points.at(-1)), mine.points]]); // it grows while it is read: the nearest corners first
  for (const [here, points] of reached) {
    for (const lane of open) {
      if (!lane.key.startsWith('round')) continue;
      for (const run of [lane.points, [...lane.points].reverse()]) {
        const end = corner(run.at(-1));
        if (corner(run[0]) === here && !reached.has(end)) reached.set(end, [...points, ...run]);
      }
    }
  }
  const from = worldOf(piece);
  const feet = homeFeet(piece, name);
  const { high } = window.PEOPLE[name];
  return S.pieces.flatMap((to) => {
    const lane = to !== piece && open.find((one) => one.key === keyOf(to));
    const there = lane && reached.get(corner(lane.points.at(-1)));
    const guests = outings.filter((one) => one.to === to);
    if (!there || guests.length >= OUT.guests || (to.who?.length && !hostsOf(to).length)) return []; // there is somebody to see
    const at = worldOf(to);
    let path = rounded(evenly([[from.x + feet.x, from.y + feet.y], ...[...there, ...[...lane.points].reverse()].map(([x, y]) => [x * U, (y * U) / 2])]));
    // Not on the toes of who lives there, nor of another guest.
    const hosts = (to.who || []).map((one) => homeFeet(to, one)).filter(Boolean).map(({ x, y }) => [at.x + x, at.y + y]).concat(guests.map((one) => one.path.at(-1)));
    const stop = path.findIndex(([x, y]) => hosts.some(([u, v]) => Math.hypot(u - x, (v - y) * 1.5) < OUT.apart));
    if (stop >= 0) path = path.slice(0, stop);
    const long = path.length * OUT.even;
    if (long < OUT.near || long > OUT.far || !onLand(path)) return [];
    const [x, y] = path.at(-1);
    if (outings.some(({ path: other }) => Math.hypot(other.at(-1)[0] - x, (other.at(-1)[1] - y) * 1.5) < OUT.apart - 1)) return []; // someone stops right there
    return hiddenAt(to, (x - at.x) / SIDE + 0.5, (y - at.y) / SIDE + MID, high) > 0.35 ? [] : [{ to, path }];
  });
}

// Someone, anyone, but not the same one twice in a row while there are others.
function goOut() {
  const folk = S.pieces.filter((piece) => shownWhole(piece) && piece.who).flatMap((piece) => piece.who.map((name) => [piece, name]))
    .filter(([piece, name]) => homeFeet(piece, name) && !window.PEOPLE[name].stays && !isOut(piece, name));
  const most = clamp(1 + Math.floor((folk.length + outings.length) / OUT.every), 1, OUT.most[isEvening() ? 1 : 0]);
  if (outings.length >= most) return;
  const any = (list) => list.splice(Math.floor(Math.random() * list.length), 1)[0];
  const free = folk.filter(([piece]) => hostsOf(piece).length > 1 || !outings.some((one) => one.to === piece)); // nobody leaves while a guest is coming
  for (const list of [free.filter(([, name]) => name !== lastOut), free.filter(([, name]) => name === lastOut)]) {
    while (list.length) {
      const [piece, name] = any(list);
      const ways = neighboursOf(piece, name);
      if (!ways.length) continue;
      // While others are out, rather to someone who does not have to wait at home for this one: so more of them can go.
      const easy = outings.length ? ways.filter(({ to }) => hostsOf(to).length !== 1 || window.PEOPLE[hostsOf(to)[0]].stays || outings.some((one) => one.to === to)) : [];
      const { to, path } = any(easy.length ? easy : ways);
      const [x, y] = path[0];
      const looks = KIND[piece.id].who[piece.who.indexOf(name)][3] ? 1 : -1;
      const way = KIND[piece.id].way || [0.5, 0.7];
      const yard = OUT.even * 3 + Math.hypot((way[0] - 0.5) * SIDE + worldOf(piece).x - x, ((way[1] - MID) * SIDE + worldOf(piece).y - y) * 1.5);
      outings.push({ piece, name, cell: keyOf(piece), to, there: keyOf(to), path, far: 0, way: 1, until: 0, x, y, yard, going: 0, face: looks, looks, poke: -1e9, hail: -1e9 });
      lastOut = name;
      return;
    }
  }
}

// Whether someone can still go on: the home stands where it stood, and there is land under the whole way.
function stillWay(one) {
  const { piece, name, cell } = one;
  if (!S.pieces.includes(piece) || keyOf(piece) !== cell || lifted(piece) || !shownWhole(piece) || !piece.who?.includes(name)) return false;
  if (one.landIs !== landNow() && onLand(one.path)) one.landIs = landIs;
  return one.landIs === landIs;
}

function moveOutings(t, dt) {
  if (quiet.matches) { outings = []; return; }
  const met = (one) => (meeting?.piece === one.piece && meeting.name === one.name) || (touch?.mode === 'hold' && touch.who === one.name && touch.meets === one.piece);
  outings = outings.filter((one) => {
    if (stillWay(one)) return true;
    cameBack.set(one.name, t);
    puffs.push({ x: one.x, y: one.y, at: t, small: true });
    return false;
  });
  for (const one of outings) {
    const { pace = 1 } = window.PEOPLE[one.name];
    const end = (one.path.length - 1) * OUT.even;
    if (one.way > 0 && !(S.pieces.includes(one.to) && keyOf(one.to) === one.there && !lifted(one.to))) Object.assign(one, { way: -1, until: 0 }); // nobody there any more
    const left = one.way > 0 ? end - one.far : one.far;
    const goes = !one.until && !met(one) && left > 0;
    // They start and stop gently, and never in the middle of a hop.
    one.going = goes ? Math.min(clamp(left / 14, 0.35), one.going + dt / 0.25) : Math.max(0, one.going - dt / 0.2);
    if (goes) one.far = clamp(one.far + one.way * one.going * pace * OUT.pace * dt, 0, end);
    const at = one.far / OUT.even;
    const [a, b] = [one.path[Math.floor(at)], one.path[Math.min(one.path.length - 1, Math.floor(at) + 1)]];
    [one.x, one.y] = [lerp(a[0], b[0], at % 1), lerp(a[1], b[1], at % 1)];
    if (goes) {
      const ahead = one.path[Math.round(clamp(at + one.way * 5, 0, one.path.length - 1))][0] - one.x;
      if (Math.abs(ahead) > 3) one.looks = Math.sign(ahead);
    } else if (one.way > 0 && one.far >= end && !one.until) {
      const [host] = hostsOf(one.to);
      one.until = t + lerp(...OUT.stays, Math.random());
      one.looks = Math.sign(worldOf(one.to).x + (host ? homeFeet(one.to, host).x : 0) - one.x) || 1;
      one.hail = t; // who lives there does what they like best
    } else if (one.until && t > one.until - 3200 && one.poke < one.hail) one.poke = t; // and so does the guest
    else if (one.until && t > one.until && !met(one)) Object.assign(one, { until: 0, way: -1 });
    else if (one.way < 0 && one.far <= 0) {
      const kind = KIND[one.piece.id].who[one.piece.who.indexOf(one.name)];
      one.looks = (one.piece._aside ? kind[4][2] : kind[3]) ? 1 : -1;
      one.home = one.face === one.looks && !one.going;
    }
    one.face = clamp(one.face + one.looks * (dt / 0.09), -1, 1); // they turn as a figure cut out of paper does
  }
  outings = outings.filter((one) => !one.home);
  // The next one, when nothing else goes on.
  if (film || drag || party || pour || meeting || landing || landMoving || glide || walk > 0 || flights.length || (replay && !replay.done) || (alone ? alone.near || strolls() : greeted < 1)) return;
  nextOuting -= dt;
  if (nextOuting > 0) return;
  nextOuting = lerp(...OUT.rest, Math.random());
  goOut();
}

function drawOuting(g, one, t) {
  const at = toScreen(one);
  const { glides } = window.PEOPLE[one.name];
  const step = Math.sin((one.far / OUT.hop) * Math.PI) * one.going;
  drawPerson(g, one.name, at.x, at.y, cam.z, t, {
    ...beatOf(one.piece, one.name), up: glides ? 0 : Math.abs(step) * 3.6, tilt: glides ? 0 : step * 0.06, turn: Math.max(0.12, Math.abs(one.face)), flip: one.face > 0, poke: one.poke, walks: one.going > 0.3,
  });
}
