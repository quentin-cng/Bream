// The finger moves the view: two fingers bring the island nearer, one goes about on it. Let go, it runs on a little; pulled too far, it comes
// back as if on a rubber band. It is never lost: from near, no more is seen than what the whole view shows. After a while without a finger, or at
// two touches on the sky, the whole island is there again.
//   beginRoam()        the fingers of `touch` have the view from now on, wherever it is
//   roamOn()           they have moved
//   letRoam(speed)     they are gone; it was `speed` fast, in points a second
//   moveRoam(t, dt)    what goes on by itself; true while the view moves
//   endRoam()          back to the whole island
//   readyNear()        while nothing moves: one more picture made ready to be seen from near
'use strict';

const ROAM = {
  near: [2, 1.5, 2.1], // how much nearer than the whole view, and the zoom that is at least and at most
  wait: 5000, // ms without a finger until it goes back
  back: 1000, // and how long that takes
  give: 0.5, // how much of the way a finger pulls it beyond its edge; less and less
  firm: 0.3, // the same for the zoom, as a power
  pull: 11, // how fast it comes back from there
  slows: 3.4, // how soon it has run out
  whole: 1.07, // hardly nearer than the whole view: that is the whole view
};

let roam = null; // { home: the whole view, sky: how small the sun was, sharp: the zoom its pictures are made for, speed, mid, hold, at, rests }

// Not while the island walks, is painted or admired: these have the view.
const mayRoam = () => arrived && !alone && !party && !pour && !walking && !drag && !stands && !(stand > 0) && (roam !== null || glide?.at !== Infinity);

const nearest = () => clamp(roam.home.z * ROAM.near[0], Math.max(ROAM.near[1], roam.home.z), Math.max(ROAM.near[2], roam.home.z));

// Where the view may lie at a zoom: [least, most] across and down. What lies on the edge of the whole view comes no further in than that edge.
function edges(z) {
  const { home: whole } = roam;
  const k = z / whole.z;
  const side = (at, a, b) => { const [least, most] = [b - (b - at) * k, a + (at - a) * k]; return least > most ? [(least + most) / 2, (least + most) / 2] : [least, most]; };
  return [side(whole.x, 0, width), side(whole.y, Math.min(safe.top + 40, whole.y), handTop())];
}

// A browser keeps its pictures no larger than they were drawn so far. The first time two fingers bring the island nearer, all of them would have to
// be read once more, in one go, and the island would stand still under the fingers. So each is drawn in its full size before, where nobody sees it.
// The same for the lights of the evening, which come on in all windows at once.
const nearby = new Set(); // the names of those that are ready
function readyNear() {
  const whole = S.pieces.filter((piece) => shownWhole(piece));
  const nameOf = (piece) => KIND[piece.id].art;
  const names = [
    ...whole.map((piece) => (KIND[piece.id].sails ? `${nameOf(piece)}-body` : nameOf(piece))),
    ...S.pieces.filter((piece) => shownPaint(piece) <= 0).map((piece) => `${nameOf(piece)}-ink`),
    ...S.pieces.flatMap((piece) => piece.who || []), 'bream-nage', 'sails',
    ...whole.map((piece) => `${nameOf(piece)}-lit`),
  ];
  const next = names.find((name) => IMG[name] && !nearby.has(name));
  if (!next) return;
  nearby.add(next);
  sheet('near', 64, 64)[1].drawImage(IMG[next], 0, 0);
}

const pulledOut = (off, size) => size * (1 - 1 / ((off * ROAM.give) / size + 1));
const asPulled = (out, size) => (size * (1 / (1 - Math.min(out / size, 0.9)) - 1)) / ROAM.give;
function beyond([least, most], v, bend, size = width) {
  if (v < least) return least - bend(least - v, size);
  return v > most ? most + bend(v - most, size) : v;
}
function zoomBeyond(z, power) {
  const [least, most] = [roam.home.z, nearest()];
  return z < least ? least * (z / least) ** power : z > most ? most * (z / most) ** power : z;
}

// Where the fingers are: the middle, and how far apart.
function fingers() {
  const { x, y, second } = touch;
  return second ? { x: (x + second.x) / 2, y: (y + second.y) / 2, apart: Math.max(24, Math.hypot(x - second.x, y - second.y)) } : { x, y, apart: 0 };
}

function beginRoam() {
  if (!roam) {
    if (meeting && !meeting.left) { meeting.left = true; meeting.ms = Math.min(meeting.ms, now() - meeting.at + 200); }
    roam = { home: fit([...S.pieces, ...framed]), sky: smallSky(), sharp: targetZoom(), speed: { x: 0, y: 0, z: 0 }, mid: { x: width / 2, y: handTop() / 2 } };
    glide = null;
  }
  const [across, down] = edges(cam.z);
  roam.hold = { ...fingers(), z: zoomBeyond(cam.z, 1 / ROAM.firm), seen: cam.z, left: beyond(across, cam.x, asPulled), top: beyond(down, cam.y, asPulled) };
  Object.assign(roam, { speed: { x: 0, y: 0, z: 0 }, at: now(), rests: false });
  touch.mode = 'roam';
}

function roamOn() {
  if (!roam) return;
  const { hold } = roam;
  const at = fingers();
  const z = hold.apart ? zoomBeyond((hold.z * at.apart) / hold.apart, ROAM.firm) : hold.seen;
  const k = z / hold.seen;
  const [across, down] = edges(z);
  roam.mid = { x: at.x, y: at.y };
  cam = { z, x: beyond(across, at.x - (hold.x - hold.left) * k, pulledOut), y: beyond(down, at.y - (hold.y - hold.top) * k, pulledOut) };
}

function letRoam(speed) {
  if (!roam) return;
  const most = 2600;
  const k = quiet.matches ? 0 : Math.min(1, most / Math.max(1, Math.hypot(speed.x, speed.y)));
  Object.assign(roam, { speed: { x: speed.x * k, y: speed.y * k, z: 0 }, at: now(), rests: false });
}

// One step of the way home from `off`, without swinging: [off, speed].
function homeward(off, speed, dt) {
  const push = speed + ROAM.pull * off;
  const fades = Math.exp(-ROAM.pull * dt);
  return [(off + push * dt) * fades, (speed - ROAM.pull * push * dt) * fades];
}

function moveRoam(t, dt) {
  if (!roam) return false;
  if (touch?.mode === 'roam') { roam.at = t; return true; }
  if (touch || Menu.open) roam.at = t; // it does not leave from under a finger
  if (roam.rests) {
    if (t - roam.at > ROAM.wait) endRoam();
    return Boolean(glide);
  }
  const { speed, mid, home: whole } = roam;
  const goal = cam.z < whole.z * ROAM.whole ? whole.z : Math.min(cam.z, nearest());
  let off;
  [off, speed.z] = homeward(cam.z - goal, speed.z, dt);
  const z = Math.abs(off) < 0.002 * goal ? goal : goal + off;
  const k = z / cam.z;
  let rests = z === goal;
  const [x, y] = edges(z).map(([least, most], i) => {
    const axis = i ? 'y' : 'x';
    const v = mid[axis] - (mid[axis] - cam[axis]) * k;
    const edge = clamp(v, least, most);
    if (v !== edge) {
      const [left, fast] = homeward(v - edge, speed[axis], dt);
      speed[axis] = fast;
      if (Math.abs(left) > 0.3 || Math.abs(fast) > 6) { rests = false; return edge + left; }
      speed[axis] = 0;
      return edge;
    }
    const gone = v + (speed[axis] * (1 - Math.exp(-ROAM.slows * dt))) / ROAM.slows;
    speed[axis] *= Math.exp(-ROAM.slows * dt);
    if (Math.abs(speed[axis]) > 6) rests = false; else speed[axis] = 0;
    return gone;
  });
  cam = { z, x, y };
  if (!rests) return true;
  if (z === whole.z) { cam = { ...whole }; roam = null; return true; }
  Object.assign(roam, { rests, sharp: z });
  sharpen();
  return true;
}

function endRoam() {
  if (!roam) return;
  frameIsland(framed, false, ROAM.back);
  if (glide) glide.back = true;
}
