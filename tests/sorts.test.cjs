// The sorts of the cards and when they open: modules/bream-island/game/sorts.js, and what the app says of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};
globalThis.window = globalThis;
require(path.join(__dirname, '../modules/bream-island/game/pieces.js'));
require(path.join(__dirname, '../modules/bream-island/game/sorts.js'));
const { handOf, locksOf } = require('../src/rules/isles.ts');
const { shelfOf } = require('../src/places/drawings/shelf.ts');

const KIND = new Map(window.PIECES.map((piece) => [piece.id, piece]));
const cards = window.PIECES.filter((piece) => !piece.on).map(({ id }) => id);

test('every card has its place in one sort, and in one group at most', () => {
  const sorted = window.SORTS.flatMap((sort) => sort.cards);
  assert.deepEqual([...sorted].sort(), [...cards].sort(), 'a card of pieces.js is in no sort of sorts.js, or in two');
  const grouped = window.GROUPS.flatMap((group) => group.cards);
  assert.equal(new Set(grouped).size, grouped.length);
  for (const id of grouped) assert.ok(cards.includes(id), id);
  assert.equal(new Set(window.SORTS.map(({ name }) => name)).size, window.SORTS.length);
});

test('nobody is ever stuck: at any number of painted drawings there is an open one that is not painted yet', () => {
  for (let painted = 0; painted < handOf('home').length - 3; painted += 1) {
    const open = handOf('home').filter((id) => window.opensAfter(id) <= painted);
    const given = window.ISLES[0].starts.length;
    assert.ok(open.length - given > painted, `with ${painted} painted only ${open.length - given} could be`);
  }
  for (const { id, starts } of window.ISLES) for (const [card] of starts) assert.equal(window.opensAfter(card), 0, `${id} begins with ${card}`);
  for (const id of ['prairie', 'puits', 'etal']) assert.equal(window.opensAfter(id), 0, 'the first start offers it');
});

test('there is always somewhere to walk to: until everything is painted, some open island has an open card', () => {
  const isles = window.ISLES.map(({ id, opens, starts }) => ({ opens, given: new Set(starts.map(([card]) => card)), hand: handOf(id) }));
  const all = isles.reduce((sum, { hand, given }) => sum + hand.length - given.size, 0);
  for (let painted = 0; painted < all; painted += 1) {
    const could = isles.filter(({ opens }) => opens <= painted).reduce((sum, { hand, given }) => sum + hand.filter((id) => !given.has(id) && window.opensAfter(id) <= painted).length, 0);
    assert.ok(could > painted, `with ${painted} painted only ${could} could be`);
  }
});

test('what opens goes by the drawings painted on all islands; what one has had stays open', () => {
  const at = (id, order, paint = KIND.get(id).steps) => ({ id, x: 0, y: order, paint, order });
  const given = [at('grove', 0), at('garden', 1), at('pond', 2)];
  const lock = (state) => { const of = locksOf(state); return ['house', 'serre', 'moulin', 'phare', 'maison-2'].map(of); };
  assert.deepEqual(lock({ pieces: given }), [0, 3, 7, 11, 0], 'those that are given do not count');
  assert.deepEqual(lock({ pieces: [...given, at('puits', 3), at('etal', 4, 100), at('maison-2', 5, 0)] }), [0, 1, 5, 9, 0]);
  const home = { pieces: [...given, at('puits', 3), at('etal', 4)], shelf: [{ id: 'verger', paint: 2500, order: 5 }] };
  assert.deepEqual(lock({ isle: 'japon', pieces: given, isles: { home } }), [0, 0, 4, 8, 0]);
  assert.deepEqual(lock({ pieces: [...given, at('phare', 3, 20)] }), [0, 3, 7, 0, 0]);
  assert.deepEqual(lock({ pieces: given, everywhere: true }), [0, 0, 0, 0, 0]);
  const { toCome } = shelfOf({ pieces: given, who: [] }, null, {});
  assert.deepEqual(toCome.filter(({ after }) => !after).map(({ id }) => id), ['house', 'prairie', 'puits', 'etal', 'verger']);
  assert.equal(toCome.find(({ id }) => id === 'observatoire').after, 11);
});
