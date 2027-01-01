const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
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
require.extensions['.webp'] = (module, filename) => { module.exports = filename; }; // a picture is its file here
globalThis.window = globalThis; // pieces.js is a script of the island’s page

// words.ts asks which phone it is on, and met.ts writes in the app's save: both are stood in for.
const { fresh, read } = require('../src/keep/save.ts');
const { createKeep } = require('../src/keep/store.ts');
const files = {};
const keep = createKeep({ texts: () => [files.main ?? null], putAside() {}, write: (text) => { files.main = text; }, erase() {} }, () => '2026-12-26');
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (request === 'react-native') return { Platform: { OS: 'ios' } };
  if (request === '../../keep') return { keep };
  return load.call(this, request, parent, ...rest);
};

const { words, piece } = require('../src/words.ts');
const { GROUPS } = require('../src/rules/stamps.ts');
const { dayOf } = require('../src/rules/day.ts');
const { STAMPS } = require('../src/places/album/pictures.ts');
const { PIECES, homesOf, nameOf } = require('../src/places/album/folk.ts');
const { note } = require('../src/places/album/met.ts');
const { spanOf } = require('../src/places/week/weeks.ts');

test('every who of the pieces has a name, every piece words', () => {
  const everyone = new Set(PIECES.flatMap((p) => (p.who ?? []).map(([name]) => name)));
  assert.equal(everyone.size, 19 + 24, 'nineteen on the first island, four more on each other one');
  for (const who of everyone) assert.ok(nameOf(who), who);
  for (const { id } of PIECES) assert.notEqual(piece(id).the, piece('nothing').the, `${id} has no words`);
});

test('every stamp has words and two paintings, every group its words', () => {
  const w = words.stamps;
  const ids = GROUPS.flatMap((group) => group.ids);
  assert.deepEqual(Object.keys(STAMPS).sort(), [...ids].sort());
  assert.deepEqual(Object.keys(w.names).sort(), [...ids].sort());
  for (const id of ids) {
    assert.ok(fs.existsSync(STAMPS[id].paint), STAMPS[id].paint);
    assert.ok(fs.existsSync(STAMPS[id].ink), STAMPS[id].ink);
  }
  for (const { key } of GROUPS) {
    assert.ok(w.groups[key].name && w.groups[key].line, key);
    assert.ok(w.groups[key].unit(2) && w.groups[key].asks(2), key);
  }
});

const pieceAt = (id, paint = 99999) => ({ id, x: 0, y: 0, paint, order: 0 });

test('the homes are counted off as the island fills them', () => {
  // A new island: each in their own drawing.
  assert.deepEqual(homesOf({ pieces: [pieceAt('grove'), pieceAt('garden'), pieceAt('pond')], who: ['zephyr', 'pomme', 'gustave'] }),
    { zephyr: 'grove', pomme: 'garden', gustave: 'pond' });
  // A second grove gets whoever has no home so far; a drawing that is not painted yet has nobody.
  assert.deepEqual(homesOf({ pieces: [pieceAt('grove'), pieceAt('puits', 10), pieceAt('grove')], who: ['zephyr', 'anatole'] }),
    { zephyr: 'grove', anatole: 'grove' });
  // A house that is being made larger keeps who lives in it, and a large house has two.
  assert.deepEqual(homesOf({ pieces: [pieceAt('maison-2', 100), pieceAt('pond')], who: ['leonie', 'gustave'] }), { leonie: 'house', gustave: 'pond' });
  assert.deepEqual(homesOf({ pieces: [pieceAt('maison-2')], who: ['leonie', 'ficelle'] }), { leonie: 'maison-2', ficelle: 'maison-2' });
  // Where it does not come out even, only who lives in a drawing of their own is placed.
  assert.deepEqual(homesOf({ pieces: [pieceAt('maison-2'), pieceAt('pond')], who: ['leonie', 'gustave'] }), { leonie: 'maison-2', gustave: 'pond' });
  assert.deepEqual(homesOf({ pieces: [pieceAt('maison-2')], who: ['odile'] }), {});
});

test('who moved in and the stamps of the island are written down on the day the island tells of them', () => {
  const today = dayOf(new Date());
  note();
  assert.equal(keep.get().met, undefined, 'without an island nothing is noted');
  keep.set({ island: { pieces: [pieceAt('grove')], who: ['zephyr'] }, met: { zephyr: '2026-12-01' }, stamps: { 'ile-1': '2026-12-01' } });
  note();
  assert.deepEqual(keep.get().met, { zephyr: '2026-12-01' });
  keep.set({ island: { pieces: ['grove', 'garden', 'pond', 'puits', 'etal'].map((id) => pieceAt(id)), who: ['zephyr', 'pomme'] } });
  // It listens to the save: no page has to be open.
  assert.deepEqual(keep.get().met, { zephyr: '2026-12-01', pomme: today });
  assert.deepEqual(keep.get().stamps, { 'ile-1': '2026-12-01', 'ile-5': today });
});

test('a save without neighbours loads as it did, and a broken list of them is put right', () => {
  assert.equal('met' in fresh('2026-12-26'), false);
  assert.equal('met' in read('{"v":1}', '2026-12-26'), false);
  assert.deepEqual(read('{"met":{"zephyr":"2026-12-01","pomme":4}}', '2026-12-26').met, { zephyr: '2026-12-01' });
  assert.deepEqual(read('{"met":"x"}', '2026-12-26').met, {});
});

const today = '2026-12-26'; // a Saturday

test('a week is named by its ends, with what is needed to tell them apart', () => {
  const plain = (monday) => spanOf(monday, today).join(' – ').replaceAll('\u00a0', ' ');
  assert.equal(plain('2026-12-14'), '14 – 20 décembre');
  assert.equal(plain('2026-06-29'), '29 juin – 5 juillet');
  assert.equal(plain('2026-06-01'), '1er – 7 juin');
  assert.equal(plain('2025-12-08'), '8 – 14 décembre 2025');
  assert.equal(plain('2025-12-29'), '29 décembre 2025 – 4 janvier 2026');
});
