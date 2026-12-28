// The kept walks: thinning, a file that is broken, the same walk twice.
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

process.env.TZ = 'Europe/Paris';

const { MOST, createWalks, readKept, thin } = require('../src/walk/kept.ts');

const walk = (start, more = {}) => ({ id: String(start), start, end: start + 60_000, seconds: 60, metres: 80, steps: 110, route: [], ...more });
const wild = (n) => Array.from({ length: n }, (_, i) => [43.6 + Math.sin(i / 7) * 0.001 + i * 1e-5, -30 + Math.cos(i / 11) * 0.001, i]);
const diskOf = (files = {}) => ({
  files,
  texts() { return [files.main ?? null, files.aside ?? null, files.before ?? null]; },
  putAside(text) { files.before = text; },
  write(text) { files.main = text; },
  erase() { for (const name of Object.keys(files)) delete files[name]; },
});

test('a long way is thinned to at most 300 points of its own, the ends and the order kept', () => {
  const route = wild(5000);
  const thinned = thin(route);
  assert.equal(thinned.length, MOST);
  assert.equal(thinned[0], route[0]);
  assert.equal(thinned.at(-1), route.at(-1));
  assert.equal(thinned.every((point, i) => !i || point[2] > thinned[i - 1][2]), true);
});

test('a straight stretch needs only its ends, a corner is kept, a short way stays as it is', () => {
  const straight = Array.from({ length: 1000 }, (_, i) => [43.6 + i * 1e-5, -30, i]);
  assert.deepEqual(thin(straight), [straight[0], straight.at(-1)]);
  const corner = [...straight, ...Array.from({ length: 1000 }, (_, i) => [43.60999, -30 + (i + 1) * 1e-5, 1000 + i])];
  assert.deepEqual(thin(corner).map((point) => point[2]), [0, 999, 1999]);
  assert.deepEqual(thin([[1, 2, 0]]), [[1, 2, 0]]);
  // Out and back on the same line: the far end is not lost.
  const back = [...straight.slice(0, 500), ...straight.slice(0, 500).reverse()];
  assert.equal(thin(back).includes(straight[499]), true);
});

test('walks are kept newest first, thinned, and the same walk only once', () => {
  const disk = diskOf();
  const walks = createWalks(disk);
  assert.deepEqual(walks.get(), { v: 1, draws: null, walks: [], aim: null, late: null, gone: {} });
  walks.add(walk(2000, { route: wild(900) }));
  walks.add(walk(1000));
  walks.add(walk(3000));
  walks.add(walk(2000, { route: wild(900), metres: 90 }));
  const kept = readKept(disk.files.main).walks;
  assert.deepEqual(kept.map((each) => each.start), [3000, 2000, 1000]);
  assert.deepEqual([kept[1].metres, kept[1].route.length], [90, MOST]);
  walks.draw(false);
  assert.equal(createWalks(diskOf({ ...disk.files })).get().draws, false);
  walks.erase();
  assert.deepEqual([disk.files, walks.get().walks], [{}, []]);
});

test('of a walk that is deleted or was too short its steps stay, by day; of one that is erased nothing', () => {
  const disk = diskOf();
  const walks = createWalks(disk);
  const at = (day, hour) => new Date(2026, 11, day, hour).getTime();
  walks.add(walk(at(24, 9), { id: 'a', steps: 1200 }));
  walks.add(walk(at(24, 18), { id: 'b', steps: 800 }));
  walks.add(walk(at(26, 9), { id: 'c', steps: null }));
  walks.remove('a');
  walks.remove('b');
  walks.remove('b'); // gone already
  walks.remove('c');
  walks.thrown(at(26, 10), 45);
  walks.thrown(at(26, 11), null);
  assert.deepEqual(readKept(disk.files.main).gone, { '2026-12-24': 2000, '2026-12-26': 45 });
  assert.deepEqual(readKept(JSON.stringify({ gone: { '2026-12-24': 2000, tomorrow: 9, '2026-12-25': 'x', '2026-12-26': -4 } })).gone, { '2026-12-24': 2000 });
  assert.deepEqual(readKept(JSON.stringify({ gone: [1] })).gone, {});
  walks.erase();
  assert.deepEqual(walks.get().gone, {});
});

test('a broken entry goes alone, and what is not known stays', () => {
  const text = JSON.stringify({ v: 2, draws: 'yes', later: 1, walks: [walk(1), { id: 'x' }, null, walk(2, { steps: null, weather: 'rain', route: [[1, 2, 3], [1, 2], 'a'] })] });
  const kept = readKept(text);
  assert.deepEqual([kept.v, kept.draws, kept.later, kept.walks.length], [2, null, 1, 2]);
  assert.deepEqual([kept.walks[1].steps, kept.walks[1].weather, kept.walks[1].route], [null, 'rain', [[1, 2, 3]]]);
});

test('a file broken as a whole gives way to the one of the last start', () => {
  const good = JSON.stringify({ v: 1, draws: true, walks: [walk(5)] });
  const first = diskOf({ main: good });
  createWalks(first).get();
  assert.equal(first.files.before, good);
  for (const main of ['{"walks":[', 'null', '[]', '']) assert.equal(createWalks(diskOf({ main, before: good })).get().walks.length, 1, main);
  assert.deepEqual(createWalks(diskOf({ main: '{', before: '}' })).get().walks, []);
});

test('the paint a walk began with is kept; what is no paint is left out, and an older file has none', () => {
  const aim = { steps: null, piece: null, day: '2026-12-26', base: 100 };
  const read = (paint) => readKept(JSON.stringify({ v: 1, walks: [], aim: { ...aim, ...paint } })).aim.paint;
  assert.deepEqual(read({ paint: { 4: 700.5, 5: 0 } }), { 4: 700.5, 5: 0 });
  assert.deepEqual(read({ paint: { 4: -1, 5: '5', 6: null, 7: 12, house: 12 } }), { 7: 12 });
  for (const paint of [{}, { paint: 'all' }, { paint: [5] }, { paint: null }]) assert.equal(read(paint), undefined);
});

test('a walk that was ended is still known as ended after the app was closed, until its end is left', () => {
  const disk = diskOf();
  const aim = { steps: 1000, piece: 'moulin', day: '2026-12-26', base: 10, paint: { 4: 5300 } };
  const kept = () => { const { ended, aim: of } = createWalks(disk).get(); return [Boolean(ended), of]; };
  createWalks(disk).ended(); // one from before the aims
  assert.deepEqual(kept(), [true, null]);
  createWalks(disk).aim(aim);
  assert.deepEqual(kept(), [false, aim]);
  createWalks(disk).ended();
  assert.deepEqual(kept(), [true, aim]);
  createWalks(disk).over(700, 0);
  assert.deepEqual(kept(), [false, null]);
});
