const assert = require('node:assert/strict');
const fs = require('node:fs');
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
require.extensions['.webp'] = (module, filename) => { module.exports = filename; }; // a picture is its file here
globalThis.window = globalThis; // pieces.js is a script of the island's page

const { shelfOf } = require('../src/places/drawings/shelf.ts');
const { pictureOf } = require('../src/places/drawings/pictures.ts');
const { wordsDrawings: w } = require('../src/places/drawings/words.ts');

const price = Object.fromEntries(window.PIECES.map((piece) => [piece.id, piece.steps]));
const at = (id, order, paint = price[id]) => ({ id, x: 0, y: order, paint, order });
const island = (pieces, who = []) => ({ pieces, who });
const ids = (list) => list.map((one) => one.id);
const start = [at('grove', 0), at('garden', 1), at('pond', 2)];
const folk = ['zephyr', 'pomme', 'gustave'];

test('a new island has three of nineteen, newest first, and the sixteen others to come with their price', () => {
  const { painted, now, toCome, of } = shelfOf(island(start, folk), null, {});
  assert.equal(of, 19);
  assert.deepEqual(ids(painted), ['pond', 'garden', 'grove']);
  assert.equal(now, null);
  assert.equal(toCome.length, 16);
  assert.deepEqual([toCome[0].id, toCome[0].steps, toCome[0].placed, toCome[0].who], ['house', 3000, false, ['leonie']]);
  assert.ok(!ids(toCome).includes('maison-2'), 'there is no house to make larger yet');
});

test('a drawing that stands twice counts once, and so does a house made larger, shown in its size', () => {
  const two = shelfOf(island([...start, at('grove', 3)], folk), null, {});
  assert.deepEqual(ids(two.painted), ['grove', 'pond', 'garden']);
  const large = shelfOf(island([at('maison-2', 3), ...start], folk), null, {});
  assert.deepEqual(ids(large.painted), ['maison-2', 'pond', 'garden', 'grove']);
  assert.ok(ids(large.toCome).includes('maison-3'));
  assert.ok(!ids(large.toCome).includes('house'));
  assert.ok(!ids(shelfOf(island([at('maison-3', 3)]), null, {}).toCome).some((id) => id.startsWith('maison')));
});

test('a drawing that was put away is still among the painted, in its size; one that was not finished is still to come', () => {
  const away = shelfOf({ ...island(start, folk), shelf: [at('maison-3', 3), at('phare', 4, 100)] }, null, {});
  assert.deepEqual(ids(away.painted), ['maison-3', 'pond', 'garden', 'grove']);
  assert.deepEqual(away.toCome.filter(({ id }) => id === 'phare').map(({ placed }) => placed), [false]);
});

test('the one being painted is told apart; a house being made larger is still among the painted', () => {
  const growing = shelfOf(island([...start, at('maison-2', 3, 100)]), 'maison-2', {});
  assert.equal(growing.now.id, 'maison-2');
  assert.equal(growing.painted[0].id, 'house');
  assert.ok(!ids(growing.toCome).some((id) => id.startsWith('maison') || id === 'house'));
  const waiting = shelfOf(island([...start, at('moulin', 3, 100), at('maison-2', 4, 0), at('house', 5)]), 'moulin', {});
  assert.deepEqual(waiting.toCome.filter((one) => one.placed).map((one) => one.id), ['maison-2']);
  assert.ok(!ids(waiting.toCome).includes('moulin'));
});

test('who lives in a painted drawing, and since when the first of them', () => {
  const { painted } = shelfOf(island([at('maison-2', 0), at('pond', 1)], ['leonie', 'ficelle', 'gustave']), null, { leonie: '2026-12-20', ficelle: '2026-12-02' });
  assert.deepEqual(painted.map(({ id, who, since }) => [id, who, since]), [['pond', ['gustave'], null], ['maison-2', ['leonie', 'ficelle'], '2026-12-02']]);
  // Who lives elsewhere already is not announced a second time.
  assert.deepEqual(shelfOf(island(start, [...folk, 'basile']), null, {}).toCome.find((one) => one.id === 'moulin').who, []);
});

test('with all nineteen painted only what becomes larger is left', () => {
  const all = shelfOf(island(window.HAND('home').map(({ id }, i) => at(id, i))), null, {});
  assert.equal(all.painted.length, 19);
  assert.deepEqual(ids(all.toCome), ['maison-2', 'boulangerie-2', 'serre-2', 'phare-2', 'botte-2', 'observatoire-2']);
});

test('every piece has its small picture, and one of its own on every island it stands on, together at most 5.5 MB', () => {
  const files = new Set();
  for (const { id: isle } of window.ISLES) for (const { id, on, isle: only } of window.PIECES) {
    const card = id.replace(/-[23]$/, '');
    if ((only && only !== isle) || !window.HAND(isle).some((one) => one.id === card || (card === 'maison' && one.id === 'house'))) continue;
    const file = pictureOf(id, isle);
    assert.ok(file && fs.existsSync(file), `${isle}/${id}: node tools/studio/drawings.mjs`);
    if (isle !== 'home') assert.ok(file.includes(`/${isle}/`), `${id} looks on ${isle} as on the first island`);
    files.add(file);
  }
  assert.equal(pictureOf('the', 'mars'), 0);
  assert.equal(pictureOf('grove'), pictureOf('grove', 'home'));
  const size = [...files].reduce((sum, file) => sum + fs.statSync(file).size, 0);
  assert.ok(size <= 5632 * 1024, `${size}`);
});

test('the words name who lives there, when they came and what it costs in one’s own days', () => {
  assert.equal(w.lives(['Basile']), 'Basile y habite');
  assert.equal(w.lives(['Léonie', 'Le renard', 'La loutre']), 'Léonie, le renard et la loutre y habitent');
  assert.equal(w.comes(['Le renard']), 'Le renard viendra y habiter');
  assert.equal(w.since('2026-12-26', '2026-12-26'), 'Depuis aujourd’hui');
  assert.equal(w.since('2026-12-01', '2026-12-26'), 'Depuis le 1er décembre');
  assert.equal(w.since('2025-12-01', '2026-12-26'), 'Depuis le 1er décembre 2025');
  assert.deepEqual([0.5, 1, 1.4, 1.6, 2.4].map(w.days), ['Moins d’une de tes journées', 'Environ une de tes journées', 'Environ une de tes journées', 'Environ 2\u00a0de tes journées', 'Environ 2\u00a0de tes journées']);
  for (const days of [0.5, 1, 7]) assert.doesNotMatch(w.daysGentle(days), /\d/);
});
