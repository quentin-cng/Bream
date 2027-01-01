// The islands of the archipelago as they are written down: modules/bream-island/game/isles.js and their pictures.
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

const game = path.join(__dirname, '../modules/bream-island/game');
require(path.join(game, 'pieces.js'));
require(path.join(game, 'isles.js'));
require(path.join(game, 'assets/isles.js'));

const { allDrawings, handOf, nameOfIsle } = require('../src/rules/isles.ts');
const { shelfOf } = require('../src/places/drawings/shelf.ts');

const KIND = new Map(window.PIECES.map((piece) => [piece.id, piece]));

test('each island has a name, a hand of known cards, a beginning in one part, and opens after the one before', () => {
  let opens = -1;
  for (const { id, name, opens: at, starts, hand } of window.ISLES) {
    assert.match(id, /^[a-z]+$/, 'it names a folder and a slot of the save: letters alone');
    assert.ok(name && at > opens, id);
    opens = at;
    for (const card of hand ?? []) assert.ok(KIND.has(card) && !KIND.get(card).on, `${id}: ${card}`);
    const places = new Set(starts.map(([, x, y]) => `${x},${y}`));
    assert.equal(starts.length, 3, 'the numbers 0 to 2 are those of the beginning');
    assert.equal(places.size, 3);
    for (const [card, x, y] of starts) {
      assert.ok(handOf(id).includes(card), `${id} begins with ${card}, which has no card there`);
      assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => places.has(`${x + dx},${y + dy}`)), `${id}: ${card} stands alone`);
    }
  }
});

test('one can open every island with what the islands before it have to paint', () => {
  let cards = 0;
  for (const { id, opens, starts } of window.ISLES) {
    assert.ok(opens <= cards, `${id} asks for ${opens}, and there are ${cards}`);
    cards += handOf(id).length - starts.length;
  }
});

test('the list of the pictures is that of the folders, and each is one that the island uses', () => {
  const assets = path.join(game, 'assets');
  const drifts = fs.readFileSync(path.join(game, 'weather.js'), 'utf8');
  const folders = fs.readdirSync(assets, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();
  assert.deepEqual(Object.keys(window.ISLE_ART).sort(), folders, 'run: node tools/studio/isles.mjs');
  for (const isle of folders) {
    assert.ok(window.ISLES.some(({ id }) => id === isle), `${isle} is no island`);
    const there = fs.readdirSync(path.join(assets, isle)).filter((file) => file.endsWith('.webp')).map((file) => path.parse(file).name).sort();
    assert.deepEqual([...window.ISLE_ART[isle]].sort(), there, 'run: node tools/studio/isles.mjs');
    const { pieces, people, land } = window.ISLE_ASSETS[isle];
    const used = new Set(['sky', 'sky-dusk', 'card-ground', ...Object.keys(people), land.lawn.name, ...land.parts.map((part) => part.name), ...there.filter((name) => new RegExp(`'${name}'|images\\.${name}\\b`).test(drifts))]);
    for (const id of Object.keys(pieces)) for (const more of ['', '-ink', '-lit', '-body']) used.add(`${KIND.get(id).art}${more}`);
    if (used.has('moulin')) used.add('sails');
    for (const name of there) assert.ok(used.has(name), `${isle}/${name} is used by nothing`);
    for (const { id } of window.PIECES.filter((piece) => (piece.isle ? piece.isle === isle : handOf(isle).includes(piece.on ? 'house' : piece.id)))) {
      assert.ok(pieces[id], `${isle}/${id} is not measured`);
      for (const more of ['', '-ink']) assert.ok(there.includes(`${KIND.get(id).art}${more}`), `${isle}/${id}${more}`);
    }
    assert.equal(Object.keys(people).length, 4, `${isle}: who lives only there`);
    for (const name of Object.keys(people)) assert.ok(there.includes(name) && window.PEOPLE[name].isle === isle, name);
  }
  for (const { id } of window.ISLES) assert.ok(fs.existsSync(path.join(assets, `isle-${id}.webp`)), `no look of ${id}: node tools/studio/isles.mjs --looks`);
});

test('a picture that stands in for another without measures of its own has its size', () => {
  // Width and height as they stand in the head of a WebP file, in its three kinds.
  const sizeOf = (file) => {
    const head = fs.readFileSync(file).subarray(0, 30);
    const kind = head.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [head.readUIntLE(24, 3) + 1, head.readUIntLE(27, 3) + 1];
    if (kind === 'VP8L') return [(head.readUInt32LE(21) & 0x3fff) + 1, ((head.readUInt32LE(21) >> 14) & 0x3fff) + 1];
    return [head.readUInt16LE(26) & 0x3fff, head.readUInt16LE(28) & 0x3fff];
  };
  const assets = path.join(game, 'assets');
  for (const [isle, names] of Object.entries(window.ISLE_ART)) {
    for (const name of names) {
      const home = path.join(assets, `${name}.webp`);
      const own = window.ISLE_ASSETS[isle]; // what is measured may have any
      const measured = Object.keys(own.pieces).some((id) => name.startsWith(KIND.get(id).art)) || [own.land.lawn, ...own.land.parts].some((part) => part.name === name) || name === 'sails';
      if (fs.existsSync(home) && !measured) assert.deepEqual(sizeOf(path.join(assets, isle, `${name}.webp`)), sizeOf(home), `${isle}/${name}`);
    }
  }
});

test('the app counts the drawings of the island one is on among the cards it has', () => {
  const at = (id, order) => ({ id, x: 0, y: order, paint: KIND.get(id).steps, order });
  const { painted, toCome, of } = shelfOf({ isle: 'japon', who: [], pieces: [at('grove', 0), at('prairie', 1), at('pond', 2), at('house', 9)] }, null, {});
  assert.deepEqual([painted.length, of], [4, 16]);
  assert.ok(toCome.some(({ id }) => id === 'maison-2') && !toCome.some(({ id }) => id === 'moulin'));
  assert.deepEqual(toCome.filter(({ id }) => id !== 'maison-2').length, 12);
  assert.ok(toCome.some(({ id }) => id === 'the') && !toCome.some(({ id }) => ['the-2', 'limonade', 'boulangerie-2'].includes(id)), 'what is only on another island is not told of here');
  assert.deepEqual([nameOfIsle('japon'), nameOfIsle('home'), nameOfIsle(undefined), nameOfIsle('mars')], ['L’île japonaise', null, null, null]);
  assert.equal(allDrawings({ pieces: [at('grove', 0)], isles: { ouest: { pieces: [at('grove', 0), at('botte', 5)] } } }).length, 2);
});
