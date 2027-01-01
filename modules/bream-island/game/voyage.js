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
// Up to where the groups are open: the highest `after` that is reached.
const openUpTo = (state) => { const have = paintedByMe(state); return Math.max(0, ...window.GROUPS.map(({ after }) => after).filter((after) => after <= have)); };
// How far that has been said. At first, when there were only three, a save counted the groups instead: hints.groups.
const toldUpTo = (state) => state.hints.opened ?? [0, 3, 7, 11][state.hints.groups];
// Once for each group that opens, over the cards. True when it is said now.
function tellGroups(wait) {
  const open = openUpTo(S);
  const told = toldUpTo(S) ?? open;
  S.hints.opened = told;
  if (shown !== 'own' || open <= told) return false;
  const here = window.GROUPS.some(({ after, cards: ids }) => after > told && after <= open && CARDS.some(({ id }) => ids.includes(id)));
  S.hints.opened = open;
  if (S.everywhere || !here) return false; // those of another island are found there
  say('De nouveaux dessins sont ouverts', 4200, () => ({ x: width / 2, y: handTop() - 6 }), wait);
  return true;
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

// The drawings as that island has them: one that was painted anew for it has other windows, another chimney, and room for its folk elsewhere. What they
// cost and who lives there is the same everywhere. The lines stay the same objects: the hand and the others hold on to them.
let PLAIN = null;
function dress(isle) {
  PLAIN ??= KINDS.map((kind) => ({ ...kind }));
  const own = window.ISLE_ASSETS[isle]?.pieces ?? {};
  KINDS.forEach((kind, i) => {
    const plain = PLAIN[i];
    const other = !plain.isle && own[plain.id];
    for (const key of Object.keys(kind)) delete kind[key];
    if (!other) { Object.assign(kind, plain); return; }
    const { id, art, steps, on, way, who } = plain;
    Object.assign(kind, { id, art, steps, ...(on && { on }), way, ...(who && { who }) }, window.LOOKS[isle]?.[id], other);
  });
}

// Draws with the pictures of that island from now on; true when they are others than before. Those of islands that are not one's own go.
function wear(isle) {
  HOME ??= { ...IMG };
  for (const id of Object.keys(ready)) if (![isle, 'home', isleOf(mine())].includes(id)) delete ready[id];
  if (worn === isle) { CARDS = handOf(isle); return false; }
  worn = isle;
  dress(isle);
  CARDS = handOf(isle);
  for (const name of Object.keys(IMG)) delete IMG[name];
  Object.assign(IMG, HOME, ready[isle]);
  return true;
}

// ---------------------------------------------------------------- the way there

// { isle, swap, name, k: how far the clouds have closed, 0 to 1, over: the other island is there, and they open, film: it is the film of this one }
let crossing = null;
const CLOSE = 0.6; // seconds, as in index.html
const OPEN = 0.8;

// The clouds are a layer of the page, not of the canvas: the browser moves them by itself, so they go on while the other land is being made, which
// takes a phone half a second. They come from both sides and close; on them stands where one is going.
const Clouds = (() => {
  const layer = document.getElementById('clouds');
  const name = layer.querySelector('b');
  let made = false;
  function gather() {
    made = true;
    const all = Array.from({ length: 12 }, (_, i) => {
      const cloud = Object.assign(new Image(), { alt: '' });
      cloud.style.cssText = `top:${(Math.floor(i / 2) + 0.5) * (100 / 6)}%;--side:${i % 2 ? 1 : -1};--wide:${128 + 14 * (i % 4)};--late:${0.02 * (i % 7)}s`;
      return cloud;
    });
    layer.prepend(...all);
  }
  const dress = () => { const night = dusk > 0.5; layer.classList.toggle('night', night); layer.querySelectorAll('img').forEach((cloud, i) => { cloud.src = IMG[`cloud-${(i % 3) + 1}${night ? '-dusk' : ''}`].src; }); };
  return {
    // now: they are there at once
    close(text, now) {
      if (!made) gather();
      dress();
      name.textContent = text;
      layer.classList.toggle('now', now);
      layer.classList.add('on');
      layer.getBoundingClientRect(); // they begin outside
      layer.classList.add('shut');
    },
    open() { layer.classList.remove('shut', 'now'); },
    dense: () => Number(getComputedStyle(layer, '::before').opacity) > 0.99,
    gone() { layer.classList.remove('on', 'shut', 'now'); },
  };
})();

// Goes over to an island, whose pictures may have to come first. swap: lays it on the screen. name: clouds close, with that on them. Without a
// name it is there at once, or the clouds are there until it is.
function cross(isle, swap, name = '') {
  ashore();
  if (!name && ready[isle]) { swap(); return; }
  const one = crossing = { isle, swap, name, k: name ? 0 : 1, over: false };
  Clouds.close(name, !name);
  Menu.sails(true);
  closet(isle).then(wake, (error) => {
    console.warn('The pictures of the island did not come', error);
    if (crossing !== one) return;
    one.over = true; // the clouds open again over the island that was there
    Voyage.close();
    if (name) say('L’île est trop loin pour l’instant', 2600, () => ({ x: width / 2, y: handTop() - 6 }), 900);
    wake();
  });
  wake();
}

function ashore() {
  if (crossing) { Menu.sails(false); Clouds.gone(); }
  crossing = null;
}

// The screen of the app is another now: the clouds are gone, and if its pictures are there, so is the island one was on the way to.
function endCrossing() {
  const one = crossing;
  ashore();
  if (one && !one.over && !one.film && ready[one.isle]) one.swap();
}

// Between two pictures. True when the island is another one now.
function crossOver() {
  if (!crossing || crossing.over || crossing.k < 1 || !ready[crossing.isle]) return false;
  // The clouds keep a time of their own, and on a busy phone they come a little later than they are counted here.
  crossing.full ??= performance.now();
  if (!Clouds.dense() && performance.now() - crossing.full < 900) return false;
  crossing.over = true;
  crossing.swap();
  Voyage.close(); // behind the clouds
  return true;
}

function moveCrossing(dt) {
  if (!crossing) return false;
  // They open once the other island has been drawn: its first picture takes longest.
  if (crossing.over && !crossing.opens) { crossing.opens = true; Clouds.open(); return true; }
  crossing.k = clamp(crossing.k + (crossing.over ? -dt / OPEN : dt / CLOSE));
  if (crossing.over && !crossing.k) ashore();
  return Boolean(crossing);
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

// One island close by, in its own sky, and those beside it small and far away; a finger draws the next one near. What scrolls is a row of empty fields over
// the picture, one for each island: where it stands says how near each of them is. Only transform and opacity change, which the browser does without drawing
// anything anew, and the game behind stands still as long as the page covers it.
const Voyage = (() => {
  const [page, sail, shut, list, stage, foot, go, grows, dots, skies] = ['isles', 'sail', 'shut', 'isles-list', 'isles-stage', 'isles-foot', 'isles-go', 'isles-film', 'isles-dots', 'isles-skies'].map((id) => document.getElementById(id));
  const slot = (isle) => `sight${isle[0].toUpperCase()}${isle.slice(1)}`; // the phone takes letters only
  const sights = {}; // how each island looked when it was last seen: a picture as text
  const slides = {}; // by island: { button, hang: it and its clouds, holds: its picture, tint, air, dot, shown: what hangs there }
  let open = false;
  let since = 0; // when it was opened
  let picked = ''; // the one in the middle
  let [apart, high] = [1, 1]; // the size of a field, in points: so far it is from one to the next

  const sightKept = (isle) => (sights[isle] ??= Phone.saved(slot(isle))[0] || '');
  const sightOf = (isle) => sightKept(isle) || (IMG[`isle-${isle}`]?.src ?? ''); // else as it may become
  const el = (tag, className, ...inside) => { const one = Object.assign(document.createElement(tag), { className }); one.append(...inside); return one; };

  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 11V8a4.6 4.6 0 0 1 9.2 0v3" fill="none"/><path d="M5.4 10.8h13.2v9.4H5.4z"/></svg>';
  function build() {
    const cloud = (n, className) => { const one = Object.assign(new Image(), { alt: '', className }); one.dataset.n = n; return one; };
    for (const { id, name } of window.ISLES) {
      const holds = el('span', 'holds');
      const lock = el('span', 'lock');
      lock.innerHTML = LOCK;
      const hang = el('div', 'hang', holds, cloud(1, 'mist a'), cloud(2, 'mist b'), cloud(3, 'mist c'), cloud(2, 'mist d'), lock);
      const button = el('button', 'isle');
      button.dataset.isle = id;
      button.addEventListener('click', ({ clientX, clientY, detail }) => {
        if (picked !== id) { glideTo(id); return; }
        // A finger on one that is far away, up at a side, draws it near.
        const { left, top } = list.getBoundingClientRect();
        const [u, v] = [(clientX - left) / apart, (clientY - top) / high];
        const beside = detail && v < 0.42 ? window.ISLES[window.ISLES.findIndex((isle) => isle.id === id) + (u > 0.7 ? 1 : u < 0.3 ? -1 : 0)]?.id : id;
        if (beside && beside !== id) glideTo(beside); else choose();
      });
      const dot = el('button', '');
      dot.dataset.to = id;
      dot.setAttribute('aria-label', name);
      dot.addEventListener('click', () => glideTo(id));
      const tint = el('i', `tint ${id}`);
      const air = el('i', `air ${id}`, ...Array.from({ length: 9 }, (_, i) => { const bit = el('i', ''); bit.style.cssText = `left:${(i * 37 + 9) % 100}%;--n:${i};--size:${0.7 + ((i * 7) % 5) * 0.16}`; return bit; }));
      skies.append(tint, air);
      stage.append(hang);
      list.append(button);
      dots.append(dot);
      slides[id] = { button, hang, holds, tint, air, dot, shown: null };
    }
  }

  // What hangs in a slide: a picture, or for the island one is on a canvas of this moment.
  function hangUp(id, thing) {
    const one = slides[id];
    if (typeof thing === 'string') {
      if (one.shown === thing) return;
      const image = Object.assign(new Image(), { alt: '', decoding: 'async', src: thing });
      one.holds.replaceChildren(image);
    } else one.holds.replaceChildren(thing);
    one.shown = thing;
  }

  const drawingsLeft = (n) => (!figures ? 'Peins encore un peu' : n === 1 ? 'Encore 1 dessin à peindre' : `Encore ${n} dessins à peindre`);
  // The state of each island on its slide, and of the one in the middle on the paper below.
  function write() {
    const at = isleOf(S);
    const all = Object.fromEntries(islesOf(S));
    for (const { id, name } of window.ISLES) {
      const left = missingFor(id, S);
      slides[id].hang.classList.toggle('far', left > 0);
      slides[id].button.setAttribute('aria-label', left ? `${name}, ${drawingsLeft(left).toLowerCase()}` : name);
      slides[id].dot.classList.toggle('far', left > 0);
    }
    const left = missingFor(picked, S);
    const [done, of] = [all[picked] ? cardsPainted(all[picked]) : 0, handOf(picked).length];
    foot.querySelector('b').textContent = ISLE[picked].name;
    foot.querySelector('small').textContent = left ? drawingsLeft(left) : !all[picked] ? 'À découvrir' : [picked === at && 'Tu es ici', figures && `${done} sur ${of}`].filter(Boolean).join(' · ') || 'À toi';
    foot.querySelector('div').style.opacity = left || all[picked] ? 1 : 0;
    foot.querySelector('div i').style.transform = `scaleX(${left ? 1 - left / ISLE[picked].opens : done / of})`;
    grows.hidden = picked !== at || !canFilm(); // film.js
    go.textContent = left ? 'Encore fermée' : picked === at ? 'Revenir ici' : all[picked] ? 'Y aller' : 'Découvrir';
    go.disabled = left > 0;
    go.classList.toggle('first', !left && picked !== at);
  }

  // Lays the slides, their skies and the dots as far as the finger has drawn them.
  let laying = 0;
  function lay() {
    laying = 0;
    const at = list.scrollLeft / apart;
    window.ISLES.forEach(({ id }, i) => {
      const { hang, tint, air, dot } = slides[id];
      const side = Math.sign(i - at);
      const off = Math.min(1, Math.abs(i - at));
      const gone = clamp(Math.abs(i - at) - 1); // further than the next one: not to be seen
      hang.style.transform = `translate3d(${(side * apart * (0.33 * off + 0.24 * gone)).toFixed(1)}px, ${(-high * ((side > 0 ? 0.36 : 0.31) * off - 0.05 * gone)).toFixed(1)}px, 0) scale(${(1 - 0.62 * off - 0.1 * gone).toFixed(4)})`;
      hang.style.opacity = ((1 - 0.1 * off) * (1 - gone)).toFixed(3);
      hang.style.zIndex = off < 0.5 ? 1 : 0;
      tint.style.opacity = (1 - off).toFixed(3);
      air.classList.toggle('on', off < 0.5);
      dot.style.transform = `scale(${(1 - 0.35 * off).toFixed(3)})`;
      dot.style.opacity = (1 - 0.5 * off).toFixed(3);
    });
    skies.firstElementChild.style.transform = `translate3d(${((-at / (window.ISLES.length - 1)) * 8).toFixed(3)}%, 0, 0)`; // it is 9 % broader than the screen: at the last island it still reaches the edge
    const near = window.ISLES[clamp(Math.round(at), 0, window.ISLES.length - 1)].id;
    if (near !== picked) pick(near);
  }
  let fetching = 0;
  function pick(id) {
    if (picked && open) Phone.feel('selection');
    picked = id;
    write();
    // One that is looked at for a while may be the next: its pictures come already.
    clearTimeout(fetching);
    if (open && !missingFor(id, S)) fetching = setTimeout(() => { if (open && picked === id) closet(id).catch(() => {}); }, 450);
  }
  list.addEventListener('scroll', () => { laying ||= requestAnimationFrame(lay); }, { passive: true });
  const placeOf = (id) => window.ISLES.findIndex((isle) => isle.id === id) * apart;
  const glideTo = (id) => list.scrollTo({ left: placeOf(id), behavior: quiet.matches ? 'instant' : 'smooth' });
  function measure() {
    [apart, high] = [list.clientWidth || 1, list.clientHeight || 1];
  }
  window.addEventListener('resize', () => { if (!open) return; const id = picked; measure(); list.scrollLeft = placeOf(id); lay(); });

  function choose() {
    if (crossing) return;
    if (missingFor(picked, S)) { Phone.feel('selection'); return; }
    Phone.feel('light');
    if (picked === isleOf(S)) { show(false); return; }
    keep();
    travel(picked); // the page stays until the clouds have closed over it
  }

  // The island one is on, as it is now. The picture is kept for when one is on another; that is done while nothing moves.
  let fresh = null; // { isle, canvas }: not kept yet
  let keeping = 0;
  function keep() {
    clearTimeout(keeping);
    if (!fresh) return;
    const { isle, canvas } = fresh;
    fresh = null;
    const was = sights[isle];
    const take = (blob) => asText(blob).then((text) => { if (sights[isle] !== was) return; sights[isle] = text; Phone.save(slot(isle), text); });
    canvas.toBlob((blob) => {
      if (!blob) return;
      if (blob.type === 'image/webp') { take(blob); return; }
      // Safari writes no WebP, and a PNG of this size is too heavy to keep.
      const [small, g] = make(360, (360 * canvas.height) / canvas.width);
      g.imageSmoothingQuality = 'high';
      g.drawImage(canvas, 0, 0, small.width, small.height);
      small.toBlob((png) => { free(small); if (png) take(png); });
    }, 'image/webp', 0.86);
  }

  function show(on) {
    if (on === open) return;
    if (on) {
      if (shown !== 'own' || alone || crossing || !ground) return;
      letGo();
      hush();
      if (!slides.home) build();
      S.hints.isles = openIsles(S);
      save();
      look();
      const night = dusk > 0.5;
      page.classList.toggle('night', night);
      for (const cloud of stage.querySelectorAll('.mist')) cloud.src = IMG[`cloud-${cloud.dataset.n}${night ? '-dusk' : ''}`].src;
      page.style.setProperty('--sky', `url("${IMG[night ? 'sky-dusk' : 'sky'].src}")`);
      const here = isleOf(S);
      for (const { id } of window.ISLES) if (id !== here) hangUp(id, sightOf(id));
      const canvas = sightNow();
      const old = slides[here].shown;
      hangUp(here, canvas);
      if (old instanceof HTMLCanvasElement) free(old);
      fresh = { isle: here, canvas };
      keeping = setTimeout(keep, 2500);
      measure();
      list.scrollLeft = placeOf(here);
      picked = '';
      lay();
      since = performance.now();
    } else { clearTimeout(fetching); keep(); }
    open = on;
    page.classList.toggle('open', on);
    page.inert = !on;
    sounds();
    wake();
    if (on) setTimeout(wake, 400);
  }

  // A dot on the button: an island is open that one has not been told of.
  let marked = null;
  function look() {
    const news = shown === 'own' && openIsles(S) > (S.hints.isles || 1);
    if (news !== marked) { marked = news; sail.classList.toggle('new', news); sail.setAttribute('aria-label', news ? 'Tes îles, une nouvelle est ouverte' : 'Tes îles'); }
    return news;
  }

  sail.addEventListener('click', () => { Phone.feel('selection'); show(true); });
  shut.addEventListener('click', () => { if (crossing) return; Phone.feel('light'); show(false); });
  go.addEventListener('click', choose);
  grows.addEventListener('click', () => { if (watchFilm()) { Phone.feel('light'); keep(); } }); // the page stays until the clouds have closed over it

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
    // Nothing of the game is to be seen any more: the page has come all the way.
    get covers() { return open && performance.now() - since > 320; },
    forget() {
      fresh = null;
      for (const { id } of window.ISLES) { if (sightKept(id)) Phone.save(slot(id), ''); sights[id] = ''; }
    },
  };
})();
