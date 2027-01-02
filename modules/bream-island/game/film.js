// The island grows once more: from the three drawings it began with to what it is now, each one in its turn, painted as it lands, while days and
// nights go by. Nothing was photographed for it: the drawings know in which order they came, so it is there for an island that is old already.
// What was moved stands where it stands now, and what was taken away is not seen.
//   watchFilm()       the clouds close, and it begins behind them
//   startFilm()       the same without clouds
//   endFilm(soft)     one's own island is there again, as it was; whatever else comes on the screen calls this first. soft: the view glides there
//   moveFilm(t, dt)   true while it goes on
//   drawFilm(t)       the paper above it: how many drawings by now, the day, and how far it is
'use strict';

const FILM = {
  all: 9000, step: [220, 660], // ms: as long as all of it may take, and how soon one drawing may come after another
  grows: 0.55, // a house that is made larger does so in that share of a step
  paints: 1.5, // how long one is painted, in steps; not longer than `brush` ms
  brush: 800,
  first: 900, last: 2600, // ms before the first one and after the last
  ahead: 800, // ms before a drawing comes that the view makes room for it
  light: 2000, // about as long is a day, and a night
};
// { steps: [{ piece, id, paint, who, day, ms: until the next one }], next, due: when that comes, began: the clouds are open, ends: when it is over,
// before it began how long it takes, light: how long a day is, final: whether it is evening outside of it, paints: what is being painted,
// [{ piece, at, ms, to, who }], seen: drawings so far, day: of the last one, done: how far the bar is }
let film = null;
let filmGone = -1e9; // when it was over: the hand comes up again

const canFilm = (state = S) => state.pieces.some((piece) => piece.order >= 3);

// What comes, one after the other. A house that is larger by now has been each of the smaller ones.
function filmOf(pieces) {
  const list = [...pieces].sort((a, b) => a.order - b.order || byDepth(a, b));
  const old = list.filter((piece) => piece.order < 3);
  const starts = old.length ? old : list.slice(0, 1);
  const steps = [];
  for (const one of list) {
    if (starts.includes(one)) continue;
    const forms = [one.id];
    while (KIND[forms[0]].on) forms.unshift(KIND[forms[0]].on);
    const piece = { id: forms[0], x: one.x, y: one.y, paint: 0, order: one.order };
    forms.forEach((id, i) => steps.push({ piece, id, paint: i < forms.length - 1 ? KIND[id].steps : one.paint, who: i < forms.length - 1 ? undefined : one.who && [...one.who], day: one.day, ms: i ? FILM.grows : 1 }));
  }
  const sum = steps.reduce((all, { ms }) => all + ms, 0);
  const step = clamp(FILM.all / sum, ...FILM.step);
  for (const one of steps) one.ms *= step;
  return { starts: starts.map(({ id, x, y, paint, order, who }) => ({ id, x, y, paint, order, who: who && [...who] })), steps, long: FILM.first + sum * step + FILM.last };
}

function watchFilm() {
  if (shown !== 'own' || alone || crossing || !ground || !canFilm()) return false;
  letGo();
  hush();
  save();
  cross(isleOf(S), startFilm, 'Au commencement');
  crossing.film = true; // whoever leaves before the clouds have closed does not find it begun
  return true;
}

// From its first picture, also when it runs already.
function startFilm() {
  const { starts, steps, long } = filmOf(kept.own.pieces);
  const final = film ? film.final : isEvening();
  shown = 'film';
  // It begins by day, and the last light is the one that is there outside of it.
  const turns = Math.round((long - FILM.last) / FILM.light);
  const light = (long - FILM.last) / (turns % 2 === Number(final) ? turns : turns + 1);
  film = { steps, light, next: 0, due: 0, began: false, ends: long, paints: [], final, seen: starts.length, day: '', done: 0 };
  begin({ ...fresh(), isle: isleOf(kept.own), seen: true, order: 1e6, pieces: starts });
  Menu.films(true);
  dusk = isEvening() ? 1 : 0;
  Menu.dress('dusk', dusk);
}

function endFilm(soft = false) {
  if (!film) return;
  const from = cam;
  film = null;
  filmGone = now();
  Menu.films(false);
  ashore();
  shown = 'own';
  begin(load());
  if (!soft) return;
  cam = from;
  frameIsland([], false, 700);
}

// By the clock of the film. For whoever wants it still, the light does not change.
function filmDark() {
  const left = Math.max(0, (film.began ? film.ends - now() : film.ends) - FILM.last);
  return !quiet.matches && Math.ceil(left / film.light - 1e-6) % 2 ? !film.final : film.final;
}

function moveFilm(t, dt) {
  if (!film || crossing) return Boolean(film);
  if (!film.began) {
    film.began = true;
    film.due = t + FILM.first;
    film.ends += t;
  }
  // One after the other; where the phone comes late, more than one at once.
  while (film.next < film.steps.length && t >= film.due) {
    const { piece, id, paint, who, day, ms } = film.steps[film.next];
    const grows = S.pieces.includes(piece);
    film.next += 1;
    film.due += ms;
    dry(piece);
    Object.assign(piece, { id, paint: 0 });
    if (!grows) {
      S.pieces.push(piece);
      film.seen += 1;
      const at = toScreen(worldOf(piece));
      if (!quiet.matches) landing = { piece, from: { x: at.x, y: at.y - 74 * cam.z }, at: t };
      puffs.push({ x: worldOf(piece).x, y: worldOf(piece).y, at: t + 130 });
      if (!reel) setTimeout(() => { if (film) Sound.play('laid'); }, 130);
    }
    if (day) film.day = day;
    film.paints = film.paints.filter((one) => one.piece !== piece);
    film.paints.push({ piece, at: t + (grows ? 0 : 160), ms: Math.min(FILM.brush, ms * FILM.paints), to: paint, who });
  }
  for (const one of film.paints) {
    const k = clamp((t - one.at) / one.ms);
    one.piece.paint = one.to * k;
    wet.at = t;
    wet.time += dt * 400;
    if (k < 1) continue;
    one.over = true;
    one.piece.who = one.who;
    if (finished(one.piece)) letPaintGo(one.piece);
  }
  film.paints = film.paints.filter((one) => !one.over);
  // The view goes back as the island grows, in one long move: there is room already for what comes next.
  const soon = [];
  for (let i = film.next, at = film.due; i < film.steps.length && at < t + FILM.ahead; i += 1) {
    const { piece: { x, y }, ms } = film.steps[i];
    soon.push({ x, y });
    at += ms;
  }
  const to = fit([...S.pieces, ...soon]);
  const k = quiet.matches ? 1 : 1 - Math.exp(-dt * 3);
  glide = null;
  cam = { z: lerp(cam.z, to.z, k), x: lerp(cam.x, to.x, k), y: lerp(cam.y, to.y, k) };
  film.done = lerp(film.done, film.next / film.steps.length, 1 - Math.exp(-dt * 6));
  if (t > film.ends) { if (reel) reel.over = true; else endFilm(true); }
  return true;
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function dayWords(day) {
  const [, month, date] = day.split('-').map(Number);
  return `${date === 1 ? '1er' : date} ${MONTHS[month - 1]}`;
}

function drawFilm() {
  const size = 18 * large;
  const text = reel && isleOf(S) === 'home' ? 'Mon île' : ISLE[isleOf(S)].name; // somebody else reads the one that is sent
  const under = [figures && `${film.seen} dessin${film.seen > 1 ? 's' : ''}`, film.day && dayWords(film.day)].filter(Boolean).join(' · ');
  const w = Math.min(width - 148, Math.max(textWidth(text, size), roomFor('88 dessins · 28 sept.', size * SMALL)) + 36);
  const h = Math.round(size * (1 + SMALL) + 27);
  const [x, y] = [(width - w) / 2, safe.top + 12];
  paper(ctx, x, y, w, h, 18, tone(PAPER));
  words(ctx, text, width / 2, y + 8 + size * 0.55, Math.min(size, (size * (w - 28)) / textWidth(text, size)));
  if (under) words(ctx, under, width / 2, y + 10 + size * 1.5, size * SMALL, tone('#7A5D40'));
  const [left, long] = [x + 16, w - 32];
  ctx.fillStyle = tone('#E4D6B8');
  round(ctx, left, y + h - 13, long, 5, 2.5);
  ctx.fill();
  if (film.done < 0.02) return;
  ctx.fillStyle = tone('#F3B04F');
  round(ctx, left, y + h - 13, Math.max(5, long * clamp(film.done)), 5, 2.5);
  ctx.fill();
}
