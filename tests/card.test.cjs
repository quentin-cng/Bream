const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const ts = require('typescript');

process.env.TZ = 'Europe/Paris';
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};
globalThis.window = globalThis; // pieces.js is a script of the island's page

require('../modules/bream-island/game/pieces.js');
const { cardName, ISLES, LETTERS, pack, PIECES, placeOf, unpack } = require('../src/rules/card.ts');

const price = Object.fromEntries(PIECES);
const piece = (id, i, paint = price[id]) => ({ id, ...placeOf(i), paint });
const card = (more = {}) => ({ day: '2026-12-26', steps: 8240, hello: 2, name: 'Camille', pieces: [piece('grove', 0), piece('garden', 1, 500), piece('pond', 2, 0)], ...more });
const full = (ids) => ids.map((id, i) => piece(id, i));
const ids = PIECES.map(([id]) => id);

// The same bytes as pack writes, by hand, for what pack never writes.
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
function byHand(fields) {
  const bits = fields.map(([value, count]) => value.toString(2).padStart(count, '0')).join('');
  const bytes = (bits.padEnd(Math.ceil(bits.length / 8) * 8, '0').match(/.{8}/g) || []).map((one) => parseInt(one, 2));
  let text = '';
  for (let i = 0; i < bytes.length; i += 2) {
    const pair = i + 1 < bytes.length;
    let value = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = 0; k < (pair ? 3 : 2); k += 1, value = Math.floor(value / 45)) text += ABC[value % 45];
  }
  return `BREAM:C1${text}`;
}
const head = [[359, 16], [0, 1], [0, 2], [0, 6]]; // day, no steps, first greeting, no name
const one = (number, place) => [[number, 6], [place, 5], [1, 1]];

test('every piece of the island has its number and its price here, and no number ever moves', () => {
  const frozen = ['house', 'maison-2', 'maison-3', 'prairie', 'grove', 'puits', 'garden', 'pond', 'etal', 'verger', 'fontaine', 'serre', 'chaumiere', 'kiosque',
    'botte', 'boulangerie', 'cabane', 'moulin', 'montgolfiere', 'phare', 'observatoire',
    'boulangerie-2', 'boulangerie-3', 'serre-2', 'serre-3', 'phare-2', 'phare-3', 'botte-2', 'botte-3', 'observatoire-2', 'observatoire-3',
    'the', 'the-2', 'the-3', 'pont', 'lanternes', 'bain', 'sable', 'carpes', 'limonade', 'limonade-2',
    'limonade-3', 'gare', 'couleurs', 'forge', 'roulotte', 'cactus', 'chocolat', 'chocolat-2', 'chocolat-3', 'patinoire',
    'tricot', 'igloo', 'poste', 'sapin', 'navire', 'navire-2', 'navire-3', 'coiffeur', 'filets', 'glacier',
    'manege', 'ancre', 'verrerie', 'verrerie-2', 'verrerie-3', 'fournee', 'geyser', 'cloche', 'cristaux', 'artifice',
    'etoiles', 'etoiles-2', 'etoiles-3', 'planetaire', 'lueurs', 'reves', 'lit', 'theatre',
  ];
  assert.deepEqual(ids.slice(0, frozen.length), frozen, 'the numbers of old cards moved: new pieces go to the end');
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length <= 256, 'a number has eight bits at most');
  for (const { id, steps } of window.PIECES) assert.equal(price[id], steps, `${id} of pieces.js is not in PIECES of card.ts, or has another price`);
});

test('the places of a card are the island’s own, in any island one can build', () => {
  const [broad, rows, places] = ['BROAD', 'ROWS', 'PLACES'].map((name) => Number(new RegExp(`const ${name} = (\\d+);`).exec(fs.readFileSync(require.resolve('../modules/bream-island/game/game.js'), 'utf8'))[1]));
  const game = [];
  for (let x = 0; x <= rows; x += 1) for (let y = 0; x + y <= rows; y += 1) if (Math.abs(x - y) <= broad) game.push(`${x},${y}`);
  assert.equal(game.length, places);
  const all = Array.from({ length: places }, (_, i) => placeOf(i));
  assert.deepEqual(all.map(({ x, y }) => `${x},${y}`).sort(), game.sort());
  // And those that came in the second step, no further than two to the side, are where the cards of then have them.
  assert.deepEqual(all.slice(19, 31), Array.from({ length: 12 }, (_, i) => (i % 2 ? { x: (i - 1) / 2, y: (i - 1) / 2 + 2 } : { x: i / 2 + 2, y: i / 2 })));
  // The first nineteen are where the cards of the first island have them.
  const first = Array.from({ length: 19 }, (_, i) => ({ x: Math.floor(i / 3) + (i % 3 === 1 ? 1 : 0), y: Math.floor(i / 3) + (i % 3 === 2 ? 1 : 0) }));
  assert.deepEqual(all.slice(0, 19), first);
  const pieces = all.map((_, i) => piece(ids[i % ids.length], i));
  assert.deepEqual(unpack(pack(card({ pieces }))).pieces, pieces);
});

test('a card comes back as it was: an empty island, a middle one, a full one', () => {
  for (const sent of [card({ pieces: [], steps: null, name: '' }), card(), card({ pieces: full(ids.slice(0, 21).filter((id) => !id.startsWith('maison'))), steps: 0, hello: 3 })]) {
    const got = unpack(pack(sent));
    assert.deepEqual({ ...got, pieces: got.pieces.map(({ paint, ...at }) => at) }, { ...sent, pieces: sent.pieces.map(({ paint, ...at }) => at) });
  }
  assert.deepEqual(unpack(pack(card({ pieces: full(ids.slice(0, 19)) }))).pieces, full(ids.slice(0, 19)));
});

test('what is painted stays painted, what is not stays so, to a sixty-fourth', () => {
  for (const [id, steps] of PIECES) {
    for (const paint of [0, 1, steps / 3, steps / 2, steps - 1, steps - 0.51, steps - 0.4, steps, steps + 900]) {
      const [got] = unpack(pack(card({ pieces: [piece(id, 4, paint)] }))).pieces;
      const painted = paint > steps - 0.5; // as the page says it
      assert.equal(got.paint > steps - 0.5, painted, `${id} ${paint} -> ${got.paint}`);
      if (painted) assert.equal(got.paint, steps);
      else assert.ok(got.paint <= paint && paint - got.paint <= steps / 64 + 1, `${id} ${paint} -> ${got.paint}`);
    }
  }
});

test('a long name with accents and emoji is kept as far as it fits, never half a sign', () => {
  const long = 'Éléonore-Françoise de l’Île 🌻🐟 Ørsted';
  const got = unpack(pack(card({ name: long }))).name;
  assert.equal(got, cardName(long));
  assert.ok(Array.from(got).length <= LETTERS && long.startsWith(got) && got.length > 12, got);
  const many = '👨‍👩‍👧‍👦'.repeat(8);
  const family = unpack(pack(card({ name: many }))).name;
  assert.ok(Buffer.byteLength(family) <= 48 && !family.endsWith('‍') && family.length > 0, JSON.stringify(family));
  assert.equal(cardName('  Zoé \n\t la   grande ‮ '), 'Zoé la grande');
  assert.equal(cardName('a\ud800b\udc00'), 'ab');
  assert.equal(cardName('Ma\u0301rie'), 'Márie');
});

test('the code stays small: at most 160 signs for nineteen places or a painted full island, and 200 for any', () => {
  const name = 'é'.repeat(24);
  const unpainted = ids.slice(0, 19).map((id, i) => piece(id, i, price[id] / 2));
  assert.ok(pack(card({ name, steps: 1234567, pieces: unpainted })).length <= 160, String(pack(card({ name, steps: 1234567, pieces: unpainted })).length));
  const more = [...ids.slice(0, 21), 'house', 'pond'].map((id, i) => piece(id, i));
  const text = pack(card({ name, steps: 1234567, pieces: more }));
  assert.ok(text.length <= 160, String(text.length));
  assert.equal(unpack(text).pieces.length, 23);
  const whole = (share) => pack(card({ name, steps: 1234567, pieces: Array.from({ length: 31 }, (_, i) => ids[i % ids.length]).map((id, i) => piece(id, i, price[id] * share)) }));
  assert.ok(whole(1).length <= 170 && whole(0.5).length <= 200, `${whole(1).length} ${whole(0.5).length}`);
});

test('an island broader than the older cards can tell has a newer card, all others keep the one their friends can read', () => {
  const on = (places, share = 1) => places.map((i) => piece(ids[i % ids.length], i, price[ids[i % ids.length]] * share));
  const all = Array.from({ length: 41 }, (_, i) => i);
  const text = pack(card({ name: 'é'.repeat(24), steps: 1234567, pieces: on(all, 0.5) }));
  assert.ok(text.startsWith('BREAM:C3') && text.length <= 240, `${text.length}`);
  assert.deepEqual(unpack(text).pieces, on(all, 0.5));
  assert.equal(unpack(pack(card({ pieces: on([0, 40]) }))).isle, undefined);
  const away = unpack(pack(card({ isle: 'ouest', pieces: on([0, 31, 40]) })));
  assert.deepEqual([away.isle, away.pieces], ['ouest', on([0, 31, 40])]);
  assert.ok(pack(card({ pieces: on(all.slice(0, 31)) })).startsWith('BREAM:C1'));
  assert.ok(pack(card({ isle: 'japon', pieces: on(all.slice(0, 31)) })).startsWith('BREAM:C2'));
  for (let cut = 8; cut < text.length; cut += 1) assert.equal(unpack(text.slice(0, cut)), null, `cut at ${cut}`);
});

test('what no card can say is left out of it', () => {
  const sent = card({ pieces: [piece('grove', 0), { id: 'licorne', x: 1, y: 0, paint: 1 }, { id: 'pond', x: 5, y: 1, paint: 1 }, { id: 'pond', x: 0, y: 0, paint: 2000 }, { id: 'puits', x: 0.5, y: 0, paint: 1 }] });
  assert.deepEqual(unpack(pack(sent)).pieces, [piece('grove', 0)]);
});

test('a piece of a later Bream is left out, the rest is there', () => {
  const [known, later] = [4, 255].map((number, place) => [[number, 8], [place, 6], [1, 1]]);
  const got = unpack(byHand([[0, 4], ...head, [3, 6], ...known, ...later, [7, 8], [2, 6], [0, 1], [32, 6]]).replace('BREAM:C1', 'BREAM:C4'));
  assert.deepEqual(got.pieces, [piece('grove', 0), piece('pond', 2, 1000)]);
});

test('a drawing after the sixty-fourth has the newest card, and every other card stays as it was', () => {
  const late = ids.slice(64);
  assert.ok(late.length > 0);
  for (const isle of ISLES) {
    const sent = card({ isle, name: 'Zoé', pieces: [piece('grove', 0), ...late.map((id, i) => piece(id, i + 1, price[id] * (i % 2 ? 1 : 0.5)))] });
    const text = pack(sent);
    assert.ok(text.startsWith('BREAM:C4'), `${isle}: ${text.slice(0, 8)}`);
    assert.deepEqual(unpack(text).pieces, sent.pieces);
    assert.equal(unpack(text).isle ?? 'home', isle);
    for (let cut = 8; cut < text.length; cut += 1) assert.ok([null, 'newer'].includes(unpack(text.slice(0, cut))), `cut at ${cut}`);
  }
  for (const id of ids.slice(0, 64)) assert.ok(pack(card({ pieces: [piece(id, 0)] })).startsWith('BREAM:C1'), id);
  const full = Array.from({ length: 41 }, (_, i) => late[i % late.length]).map((id, i) => piece(id, i, price[id] / 2));
  assert.ok(pack(card({ isle: 'minuit', name: 'é'.repeat(24), steps: 1234567, pieces: full })).length <= 260, 'it still fits the stamp');
});

test('a place that an older card could not have is left out of it', () => {
  assert.deepEqual(unpack(byHand([...head, [2, 5], ...one(4, 0), ...one(7, 31)])).pieces, [piece('grove', 0)]);
});

test('a newer card says so', () => {
  assert.equal(unpack('BREAM:C5ANYTHING'), 'newer');
  assert.equal(unpack('BREAM:C9'), 'newer');
});

test('anything else is no card: never a crash', () => {
  for (const nothing of [null, undefined, 7, {}, [], '', 'BREAM', 'BREAM:C', 'BREAM:C0ABC', 'BREAM:C1', 'bream:c1abc', 'https://example.org', ` ${pack(card())}`, `${pack(card())}0`, `${pack(card())}00`, `BREAM:C1${'0'.repeat(900)}`, 'BREAM:C1:::', 'BREAM:C1a', 'BREAM:C1ü']) {
    assert.equal(unpack(nothing), null, JSON.stringify(nothing));
  }
  assert.equal(unpack(byHand([...head, [2, 5], ...one(4, 3), ...one(6, 3)])), null, 'two pieces on one place');
  assert.equal(unpack(byHand([[359, 16], [0, 1], [0, 2], [1, 6], [0xff, 8], [0, 5]])), null, 'a name that is no writing');
  assert.equal(unpack(byHand([[359, 16], [0, 1], [0, 2], [1, 6], [10, 8], [0, 5]])), null, 'a name with a new line');
  assert.equal(unpack(byHand([...head, [0, 5], [1, 1]])), null, 'something behind the end');
  const text = pack(card({ name: 'Zoé', pieces: full(ids.slice(0, 9)) }));
  for (let cut = 8; cut < text.length; cut += 1) assert.equal(unpack(text.slice(0, cut)), null, `cut at ${cut}`);
  // Chance: whatever is read from a damaged or made-up text is a card as the game knows one.
  let seed = 7;
  const chance = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let i = 0; i < 20000; i += 1) {
    const signs = i % 2 ? Array.from(text) : Array.from(`BREAM:C1${'0'.repeat(chance(90))}`);
    for (let k = chance(6) + 1; k > 0; k -= 1) signs[8 + chance(Math.max(1, signs.length - 8))] = ABC[chance(45)];
    const got = unpack(signs.join(''));
    if (got === null) continue;
    assert.match(got.day, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(got.hello >= 0 && got.hello < 4 && got.name === cardName(got.name));
    assert.ok(got.pieces.every((p) => price[p.id] && p.paint >= 0 && p.paint <= price[p.id] && Math.abs(p.x - p.y) <= 2 && p.x + p.y <= 12));
  }
});

test('the page that reads a card knows where the card shows its code', () => {
  const page = fs.readFileSync(require.resolve('../modules/bream-island/game/read.js'), 'utf8');
  const [, numbers] = page.match(/const CARD = (\{[^}]+\});/);
  assert.deepEqual(new Function(`return ${numbers}`)(), { w: 1080, h: 1620, ...require('../src/rules/card.ts').STAMP });
});

test('a card opened twice is listed once, with the day it first came', () => {
  const { withCard } = require('../src/rules/card.ts');
  const one = withCard([], 'BREAM:C1A', '2026-12-20', 'a');
  const two = withCard(one.cards, 'BREAM:C1B', '2026-12-21', 'b');
  const again = withCard(two.cards, 'BREAM:C1A', '2026-12-26', 'c');
  assert.equal(again.id, 'a');
  assert.deepEqual(again.cards, [{ id: 'b', day: '2026-12-21', text: 'BREAM:C1B' }, { id: 'a', day: '2026-12-20', text: 'BREAM:C1A' }]);
});

test('a card tells the week, and today alone while the week has nothing else', () => {
  const { toldSteps } = require('../src/rules/card.ts');
  const days = (...walked) => walked.map((steps, i) => ({ date: `2026-12-${20 + i}`, steps })); // the 21st is a Monday
  assert.deepEqual(toldSteps(days(9000, 4000, null, 2500), '2026-12-23'), { steps: 6500, of: 'week' });
  assert.deepEqual(toldSteps(days(9000, 4000), '2026-12-21'), { steps: 4000, of: 'today' }, 'Sunday belongs to the week before');
  assert.deepEqual(toldSteps(days(9000, null, 0, 800), '2026-12-23'), { steps: 800, of: 'today' });
  assert.deepEqual(toldSteps(days(9000, 3000, null), '2026-12-22'), { steps: 3000, of: 'week' });
  assert.equal(toldSteps(days(9000, null, 0), '2026-12-22'), null, 'nothing seen is not zero');
});

test('in gentle mode the steps are told only when asked for there', () => {
  const { tellsSteps } = require('../src/rules/card.ts');
  const { read } = require('../src/keep/save.ts');
  const old = read('{"v":1,"gentle":true,"postcard":{"steps":true,"hello":2},"cards":[{"id":"a","day":"2026-12-20","text":"BREAM:C1A"}]}', '2026-12-26');
  assert.equal(tellsSteps(old.postcard, old.gentle), false, 'an old save says true, and gentle mode tells none');
  assert.equal(tellsSteps(old.postcard, false), true);
  assert.equal(tellsSteps({ steps: false, gentle: true }, true), true);
  assert.equal(tellsSteps({ steps: true, gentle: 'oui' }, true), false);
  assert.equal(old.cards.length, 1);
});

test('the drawings that are painted are counted as the island has them', () => {
  const { paintedOn } = require('../src/rules/card.ts');
  assert.equal(paintedOn([piece('grove', 0), piece('garden', 1, price.garden - 0.4), piece('pond', 2, price.pond - 1), piece('maison-2', 3, 10), { id: 'licorne', paint: 99999 }]), 3);
  assert.equal(paintedOn([]), 0);
});

test('one’s own card is known again', () => {
  const { isOwn, withOwn } = require('../src/rules/card.ts');
  const one = withOwn(undefined, 'A');
  assert.deepEqual(one, ['A']);
  assert.equal(withOwn(one, 'A'), one, 'nothing new to keep');
  assert.deepEqual(withOwn(withOwn(one, 'B'), 'A'), ['A', 'B']);
  assert.ok(isOwn(one, 'A') && !isOwn(one, 'B') && !isOwn('A', 'A') && !isOwn(undefined, 'A'));
  let many = [];
  for (let i = 0; i < 100; i += 1) many = withOwn(many, String(i));
  assert.equal(many.length, 40);
  assert.equal(many[0], '99');
});

test('the card of another island says which; that of the first is what it always was', () => {
  for (const isle of ISLES.slice(1)) {
    const text = pack(card({ isle }));
    assert.ok(text.startsWith('BREAM:C2'), 'a Bream of before the archipelago says that it is newer');
    assert.deepEqual(unpack(text), { ...card(), isle, pieces: unpack(pack(card())).pieces });
  }
  assert.equal(pack(card({ isle: 'home' })), pack(card()));
  assert.ok(pack(card()).startsWith('BREAM:C1'));
  assert.equal('isle' in unpack(pack(card())), false);
  assert.equal(pack(card({ isle: 'mars' })), pack(card()), 'an island that is not in the list');
});

test('an island that a later Bream has is a newer card; the first in the new kind is none', () => {
  const of = (isle) => byHand([[isle, 4], ...head, [0, 5]]).replace('BREAM:C1', 'BREAM:C2');
  assert.equal(unpack(of(1)).isle, 'japon');
  assert.equal(unpack(of(15)), 'newer');
  assert.equal(unpack(of(0)), null);
  assert.equal(unpack('BREAM:C2'), null);
});

test('every island has its number here, and none ever moves', () => {
  require('../modules/bream-island/game/isles.js');
  assert.deepEqual(ISLES.slice(0, 7), ['home', 'japon', 'ouest', 'hiver', 'maree', 'braise', 'minuit']);
  assert.deepEqual(window.ISLES.map(({ id }) => id), ISLES);
  assert.ok(ISLES.length <= 16, 'a number has four bits');
});
