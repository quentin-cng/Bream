// The archipelago (isles.js): which islands are open, the page where one chooses among them, and the way from one to the other, behind clouds.
// Steps, their book and the reserve belong to whoever walks and go along; drawings, and what is on the shelf, belong to their island. All of it
// is one save, so that a step is never in two islands.
'use strict';

const ISLE = Object.fromEntries(window.ISLES.map((isle) => [isle.id, isle]));
const isleOf = (state) => (ISLE[state?.isle] ? state.isle : 'home');
// Its cards, by what they are; those that open later stand after the others of their sort.
const handOf = (isle) => {
  const place = ({ id }) => window.sortOf(id) * 100 + (window.SORTS[window.sortOf(id)].cards.indexOf(id) + 1 || 99);
  return window.HAND(isle).map(({ id }) => KIND[id]).filter(Boolean).sort((a, b) => place(a) - place(b));
};

// What stands on an island when one comes for the first time.
const begun = (isle) => ({ pieces: painted(ISLE[isle].starts), shelf: [] });
// Each island one has been on: [id, { pieces, shelf }].
const islesOf = (state) => [[isleOf(state), state], ...Object.entries(state.isles || {}).filter(([id]) => ISLE[id] && id !== isleOf(state))];

const coloured = (piece) => Boolean(KIND[piece.id].on) || finished(piece); // a house that is being made larger was painted before
// Drawings of one's own that are painted, on all islands: those that stood there from the beginning are not counted.
const paintedByMe = (state) => islesOf(state).flatMap(([, isle]) => owned(isle)).filter((piece) => piece.order >= 3 && coloured(piece)).length;
const cardsPainted = (isle) => new Set(owned(isle).filter(coloured).map((piece) => rootOf(piece.id))).size;

const missingFor = (id, state) => (state.everywhere || isleOf(state) === id || state.isles?.[id] ? 0 : Math.max(0, ISLE[id].opens - paintedByMe(state)));
const openIsles = (state) => window.ISLES.filter(({ id }) => !missingFor(id, state)).length;

// How many drawings are still to be painted until that card can be placed (sorts.js). 0: it can. What one has already stays what it is, and what one
// has had once can be had again.
function lockOf(id) {
  if (shown !== 'own' || S.everywhere || !window.opensAfter(id) || islesOf(S).some(([, isle]) => owned(isle).some((piece) => rootOf(piece.id) === id))) return 0;
  return Math.max(0, window.opensAfter(id) - paintedByMe(S));
}
const openGroups = (state) => { const have = paintedByMe(state); return window.GROUPS.filter(({ after }) => after <= have).length; };
// Once for each group that opens, over the cards. True when it is said now.
function tellGroups(wait) {
  const open = openGroups(S);
  if (shown !== 'own' || open <= (S.hints.groups ?? open)) { S.hints.groups ??= open; return false; }
  S.hints.groups = open;
  if (!S.everywhere) say('De nouveaux dessins sont ouverts', 4200, () => ({ x: width / 2, y: handTop() - 6 }), wait);
  return !S.everywhere;
}

// ---------------------------------------------------------------- pictures

let HOME = null; // all pictures of the first island
let worn = 'home'; // whose pictures the page draws with
const closets = {}; // island: a promise of its own pictures, by name
const ready = { home: {} }; // those that have come

const patient = async (file) => {
  for (let tries = 1; ; tries += 1) {
    try { return await fetchPicture(file); } catch (error) { if (tries === 3) throw error; await breathe(500 * tries); }
  }
};
function closet(isle) {
  if (ready[isle]) return Promise.resolve(ready[isle]);
  closets[isle] ??= Promise.all((window.ISLE_ART[isle] || []).map(async (name) => [name, await patient(`${isle}/${name}`)]))
    .then((all) => (ready[isle] = Object.fromEntries(all)))
    .finally(() => { delete closets[isle]; });
  return closets[isle];
}

// Draws with the pictures of that island from now on; true when they are others than before. Those of islands that are not one's own go.
function wear(isle) {
  HOME ??= { ...IMG };
  CARDS = handOf(isle);
  for (const id of Object.keys(ready)) if (![isle, 'home', isleOf(mine())].includes(id)) delete ready[id];
  if (worn === isle) return false;
  worn = isle;
  for (const name of Object.keys(IMG)) delete IMG[name];
  Object.assign(IMG, HOME, ready[isle]);
  return true;
}

// ---------------------------------------------------------------- the way there

// { isle, swap, name, k: how far the clouds have closed, 0 to 1, over: the other island is there, and they open }
let crossing = null;
const CLOSE = 0.6; // seconds
const OPEN = 0.8;

// Goes over to an island, whose pictures may have to come first. swap: lays it on the screen. name: clouds close, with that on them. Without a
// name it is there at once, or the clouds are there until it is.
function cross(isle, swap, name = '') {
  ashore();
  if (!name && ready[isle]) { swap(); return; }
  const one = crossing = { isle, swap, name, k: name ? 0 : 1, over: false };
  Menu.sails(true);
  closet(isle).then(wake, (error) => {
    console.warn('The pictures of the island did not come', error);
    if (crossing !== one) return;
    one.over = true; // the clouds open again over the island that was there
    if (name) say('L’île est trop loin pour l’instant', 2600, () => ({ x: width / 2, y: handTop() - 6 }), 900);
    wake();
  });
  wake();
}

function ashore() {
  if (crossing) Menu.sails(false);
  crossing = null;
}

// The screen of the app is another now: the clouds are gone, and if its pictures are there, so is the island one was on the way to.
function endCrossing() {
  const one = crossing;
  ashore();
  if (one && !one.over && ready[one.isle]) one.swap();
}

// Between two pictures. True when the island is another one now.
function crossOver() {
  if (!crossing || crossing.over || crossing.k < 1 || !ready[crossing.isle]) return false;
  crossing.over = true;
  crossing.swap();
  return true;
}

function moveCrossing(dt) {
  if (!crossing) return false;
  crossing.k = clamp(crossing.k + (crossing.over ? -dt / OPEN : dt / CLOSE));
  if (crossing.over && !crossing.k) ashore();
  return Boolean(crossing);
}

// Clouds come from both sides and close; on them stands where one is going.
function drawCrossing() {
  if (!crossing) return;
  const k = ease(crossing.k);
  const white = clamp(k * 1.7 - 0.7);
  if (!quiet.matches) {
    for (let i = 0; i < 12; i += 1) {
      const side = i % 2 ? 1 : -1;
      const image = IMG[`cloud-${(i % 3) + 1}`];
      const w = Math.max(width, height * 0.62) * (0.95 + 0.12 * (i % 4));
      const h = (w * image.height) / image.width;
      const late = clamp(k * 1.35 - 0.05 * (i % 7));
      ctx.globalAlpha = clamp(k * 3);
      ctx.drawImage(image, width / 2 - w / 2 + side * lerp(width / 2 + w / 2, width * 0.2, late), (height * (Math.floor(i / 2) + 0.5)) / 6 - h / 2, w, h);
    }
  }
  ctx.globalAlpha = quiet.matches ? k : white;
  ctx.fillStyle = tone(CREAM);
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = white;
  if (crossing.name) words(ctx, crossing.name, width / 2, height * 0.45, clamp(Math.min(30 * large, ((width - 48) / textWidth(crossing.name, 100)) * 100), 16, 44), tone(INK));
  ctx.globalAlpha = 1;
}

// One goes to another island of one's own. What is being painted here waits; from now on the steps paint there.
function travel(to) {
  if (shown !== 'own' || !ground || to === isleOf(S) || !ISLE[to] || missingFor(to, S)) return false;
  letGo();
  hush();
  cross(to, () => {
    const { pieces, shelf } = S;
    const { [to]: there = begun(to), ...others } = S.isles;
    const next = { ...S, isle: to, isles: { ...others, [isleOf(S)]: { pieces, shelf } }, ...there };
    begin(next);
    save();
  }, ISLE[to].name);
  return true;
}

// ---------------------------------------------------------------- the page with all islands

const Voyage = (() => {
  const [page, sail, shut, list, foot] = ['isles', 'sail', 'shut', 'isles-list', 'isles-foot'].map((id) => document.getElementById(id));
  const slot = (isle) => `sight${isle[0].toUpperCase()}${isle.slice(1)}`; // the phone takes letters only
  const sights = {}; // how each island looked when it was last seen: a picture as text
  let open = false;
  let picked = ''; // a closed one that was touched: what it asks for is at the foot

  const sightKept = (isle) => (sights[isle] ??= Phone.saved(slot(isle))[0] || '');
  const sightOf = (isle) => sightKept(isle) || (IMG[`isle-${isle}`]?.src ?? ''); // else as it may become
  const drawingsLeft = (n) => (!figures ? 'Peins encore un peu' : n === 1 ? 'Encore 1 dessin à peindre' : `Encore ${n} dessins à peindre`);

  function write() {
    const at = isleOf(S);
    const all = Object.fromEntries(islesOf(S));
    list.replaceChildren(...window.ISLES.map(({ id, name }) => {
      const left = missingFor(id, S);
      const button = document.createElement('button');
      button.className = `isle${left ? ' far' : ''}${id === at ? ' here' : ''}`;
      const image = Object.assign(new Image(), { src: sightOf(id), alt: '' });
      const paper = Object.assign(document.createElement('span'), { className: 'paper' });
      paper.append(Object.assign(document.createElement('b'), { textContent: name }), Object.assign(document.createElement('small'), {
        textContent: left ? (figures ? `Encore ${left} dessin${left > 1 ? 's' : ''}` : 'Plus tard') : id === at ? 'Tu es ici' : !all[id] ? 'À découvrir' : figures ? `${cardsPainted(all[id])} sur ${handOf(id).length}` : 'À toi',
      }));
      button.append(image, paper);
      button.dataset.isle = id;
      button.addEventListener('click', () => choose(id));
      return button;
    }));
    const left = picked ? missingFor(picked, S) : 0;
    const [done, of] = [cardsPainted(S), handOf(at).length];
    foot.querySelector('small').textContent = left ? 'Pour ouvrir cette île' : 'Tes pas peignent en ce moment';
    foot.querySelector('b').textContent = ISLE[left ? picked : at].name;
    foot.querySelector('span').textContent = left ? drawingsLeft(left) : figures ? `${done} sur ${of}` : '';
    foot.querySelector('i').style.width = `${100 * (left ? 1 - left / ISLE[picked].opens : done / of)}%`;
  }

  function choose(isle) {
    if (missingFor(isle, S)) { picked = isle; Phone.feel('selection'); write(); return; }
    Phone.feel('light');
    show(false);
    travel(isle);
  }

  function show(on) {
    if (on === open) return;
    if (on) {
      if (shown !== 'own' || alone || crossing) return;
      picked = '';
      letGo();
      hush();
      S.hints.isles = openIsles(S);
      save();
      page.style.setProperty('--sky', `url("${IMG.sky.src}")`);
      write();
      look();
      sendPictures(0, () => open); // this island as it is now
    }
    open = on;
    page.classList.toggle('open', on);
    page.inert = !on;
    wake();
  }

  // A dot on the button: an island is open that one has not been told of.
  let marked = null;
  function look() {
    const news = shown === 'own' && openIsles(S) > (S.hints.isles || 1);
    if (news !== marked) { marked = news; sail.classList.toggle('new', news); sail.setAttribute('aria-label', news ? 'Tes îles, une nouvelle est ouverte' : 'Tes îles'); }
    return news;
  }

  sail.addEventListener('click', () => { Phone.feel('selection'); show(true); });
  shut.addEventListener('click', () => { Phone.feel('light'); show(false); });

  return {
    look,
    // Once for each island that opens, to whoever comes in.
    calls() {
      if (!look() || (S.hints.told || 1) >= openIsles(S) || said || meeting) return;
      S.hints.told = openIsles(S);
      say('Une nouvelle île est ouverte', 4200, () => ({ x: width - 32, y: safe.top + 164, under: true }), 2300);
      save();
    },
    close: () => show(false),
    get open() { return open; },
    // The picture that was made of one's own island, for this page, smaller.
    saw(isle, canvas) {
      const [small, g] = make(320, (320 * canvas.height) / canvas.width);
      g.imageSmoothingQuality = 'high';
      g.drawImage(canvas, 0, 0, small.width, small.height);
      sights[isle] = small.toDataURL('image/webp', 0.85);
      free(small);
      Phone.save(slot(isle), sights[isle]);
      if (open) write();
    },
    forget() { for (const { id } of window.ISLES) { if (sightKept(id)) Phone.save(slot(id), ''); sights[id] = ''; } },
  };
})();
