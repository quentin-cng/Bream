const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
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

const { fresh, read, write } = require('../src/keep/save.ts');
const { createKeep } = require('../src/keep/store.ts');

const sample = fs.readFileSync(path.join(__dirname, 'keep/v1.json'), 'utf8');
const today = '2027-02-01';
// What came after version 1 was first kept: such a file gets these.
const later = { sounds: { on: true, air: true, steps: false }, shots: [], opened: null, finds: [], postcard: { steps: true }, cards: [],
  why: [], body: { born: null, cm: null }, weight: { on: false, aim: null, hidden: false }, weighings: [], plan: null };

// Files as the store sees them, with a count of what was written.
const diskOf = (files = {}) => ({
  files,
  writes: 0,
  texts() { return [files.main ?? null, files.aside ?? null, files.before ?? null]; },
  putAside(text) { files.before = text; },
  write(text) { this.writes += 1; files.main = text; },
  erase() { for (const name of Object.keys(files)) delete files[name]; },
});

test('a kept file of version 1 loads with every value, and what is not known stays in it', () => {
  const save = read(sample, today);
  const begun = { hello: JSON.parse(sample).first }; // whoever has a goal is not asked again why they came
  assert.deepEqual(save, { ...JSON.parse(sample), ...later, ...begun });
  assert.deepEqual(JSON.parse(write(save)), { ...JSON.parse(sample), ...later, ...begun });
});

test('finds, received cards and one’s own card are kept, and a broken one goes alone', () => {
  const full = { opened: '2027-01-30', finds: [{ id: 'plume', day: '2027-01-08' }, { id: 'gland' }, 4], postcard: { steps: false, later: 1 },
    cards: [{ id: 'a', day: '2027-01-09', text: 'BREAM:C1' }, { id: 'b', day: 'x', text: 'BREAM:C1' }, { id: 'c', day: '2027-01-10' }] };
  const save = read(JSON.stringify(full), today);
  assert.equal(save.opened, '2027-01-30');
  assert.deepEqual(save.finds, [{ id: 'plume', day: '2027-01-08' }]);
  assert.deepEqual(save.postcard, { steps: false, later: 1 });
  assert.deepEqual(save.cards, [{ id: 'a', day: '2027-01-09', text: 'BREAM:C1' }]);
  assert.equal(read('{"opened":"yesterday"}', today).opened, null);
});

test('what an older version kept and nothing reads any more stays in the file', () => {
  const old = { gone: '2027-01-30', postcard: { steps: false, hello: 2 } };
  const save = read(JSON.stringify(old), today);
  assert.deepEqual(save.postcard, old.postcard);
  const written = JSON.parse(write(save));
  assert.deepEqual([written.gone, written.postcard], [old.gone, old.postcard]);
});

test('a field of the wrong kind falls back alone, never the whole file', () => {
  const broken = { ...JSON.parse(sample), name: 12, rest: 9, gentle: 'yes', reminder: { on: true, hour: 31, minute: 5, sound: 'x' },
    goals: [{ from: 'soon', steps: 4000 }, { from: '2026-12-26', steps: 5000 }, null], seen: { welcome: '2026-12-26', other: 3 }, stamps: [],
    shots: [{ at: 5, w: 720, h: 900, evening: true, lies: { x: 1, y: 2, w: 3, h: 'high', unit: 1 } }, { at: 0, w: 720, h: 900 }, 4] };
  const save = read(JSON.stringify(broken), today);
  assert.equal(save.name, '');
  assert.equal(save.rest, 2);
  assert.equal(save.gentle, false);
  assert.deepEqual(save.reminder, { on: true, hour: 18, minute: 5, sound: 'x' });
  assert.deepEqual(save.goals, [{ from: '2026-12-26', steps: 5000 }]);
  assert.deepEqual(save.seen, { welcome: '2026-12-26' });
  assert.deepEqual(save.stamps, {});
  assert.deepEqual(save.shots, [{ at: 5, w: 720, h: 900, evening: true, lies: null }]);
  assert.equal(save.first, '2026-12-26');
  assert.deepEqual(save.island, JSON.parse(sample).island);
  assert.deepEqual(save['added-later'], { kept: true });
});

test('the other islands are read like the first; what is broken of them falls away alone', () => {
  const pieces = [{ id: 'puits', x: 0, y: 1, paint: 1500, order: 1 }];
  const of = (island) => { const { isle, isles, everywhere } = read(JSON.stringify({ island: { pieces: [], ...island } }), today).island; return { isle, isles, everywhere }; };
  assert.deepEqual(of({ isle: 'ouest', isles: { home: { pieces, shelf: [{ id: 'phare', paint: 7500, order: 4 }] } }, everywhere: true }),
    { isle: 'ouest', isles: { home: { pieces, shelf: [{ id: 'phare', paint: 7500, order: 4 }] } }, everywhere: true });
  assert.deepEqual(of({ isle: 7, isles: { home: 3, japon: { pieces: [...pieces, { x: 2 }] } }, everywhere: 'yes' }), { isle: 'home', isles: { japon: { pieces } }, everywhere: false });
  assert.deepEqual(of({ isles: [1] }).isles, {});
  assert.deepEqual(of({}), { isle: undefined, isles: undefined, everywhere: undefined });
});

test('an island with a field missing or broken keeps the rest of itself', () => {
  const save = read(JSON.stringify({ island: { pieces: [{ id: 'house', x: 1, y: 2 }, { x: 3 }], bank: 'much', linked: true } }), today);
  assert.deepEqual(save.island, { pieces: [{ id: 'house', x: 1, y: 2, paint: 0, order: 0 }], bank: 0, walked: 0, seen: false, linked: true,
    finger: false, evening: false, big: false, book: null, who: [], places: 0 });
  const { shelf } = read(JSON.stringify({ island: { pieces: [], shelf: [{ id: 'phare', paint: 7500, order: 4 }, { id: 'pond' }, 7, { paint: 3 }] } }), today).island;
  assert.deepEqual(shelf, [{ id: 'phare', paint: 7500, order: 4 }, { id: 'pond', paint: 0, order: 0 }]);
  assert.equal(read('{"island":7}', today).island, null);
});

test('every field has a default, and a newer file keeps its number', () => {
  assert.deepEqual(fresh(today), { v: 1, first: today, name: '', goals: [], rest: 2, gentle: false, reminder: { on: false, hour: 18, minute: 0 },
    island: null, seen: {}, stamps: {}, hello: null, ...later });
  assert.equal(read('{"v":3}', today).v, 3);
  assert.equal(read('{"v":"x"}', today).v, 1);
  for (const file of [null, '', '{"v":1,', '[]', '7', 'null']) assert.equal(read(file, today), null);
});

test('what came with the first start, the weight and the plan is mended field by field', () => {
  const raw = { why: ['weight', 7], body: { born: 1984, cm: 9 }, weight: { on: true, aim: -3, hidden: 'no' }, weighings: [{ at: 20, kg: 80 }, { at: 10, kg: 81 }, { at: 5 }, null],
    plan: { level: 2, week: 11, done: [{ day: '2026-12-27', walk: 'a', felt: 'hard' }, { day: 'x', walk: 'b' }, { day: '2026-12-28', walk: 'c', felt: 'so' }], weeks: 1, since: '2026-12-26' } };
  const save = read(JSON.stringify(raw), today);
  assert.deepEqual(save.why, ['weight']);
  assert.deepEqual(save.body, { born: 1984, cm: null });
  assert.deepEqual(save.weight, { on: true, aim: null, hidden: false });
  assert.deepEqual(save.weighings, [{ at: 10, kg: 81 }, { at: 20, kg: 80 }]);
  assert.deepEqual(save.plan, { level: 2, week: 7, done: [{ day: '2026-12-27', walk: 'a', felt: 'hard' }, { day: '2026-12-28', walk: 'c', felt: null }], weeks: 1, since: '2026-12-26',
    last: '2026-12-28', walks: 0, seconds: 0, over: false, stays: false, asked: null });
  assert.equal(read('{"plan":{"level":9}}', today).plan, null);
  assert.equal(read('{"hello":"2027-01-02"}', today).hello, '2027-01-02');
});

test('the file of the last start is put aside, and taken when the main one is broken', () => {
  const disk = diskOf({ main: sample });
  assert.equal(createKeep(disk, () => today).get().name, 'Camille');
  assert.equal(disk.files.before, sample);

  const broken = diskOf({ main: '{"v":1,"na', before: sample });
  assert.equal(createKeep(broken, () => today).get().name, 'Camille');
  assert.equal(broken.files.before, sample, 'the good file is not written over with the broken one');
});

test('the one written aside is taken when the app was ended between the two halves of a write', () => {
  const disk = diskOf({ aside: JSON.stringify({ name: 'newer' }), before: sample });
  assert.equal(createKeep(disk, () => today).get().name, 'newer');
});

test('the day of the first start is written, and stays', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const disk = diskOf();
  assert.equal(createKeep(disk, () => today).get().first, today);
  t.mock.timers.tick(300);
  assert.equal(createKeep(disk, () => '2027-03-09').get().first, today);
});

test('writes are gathered for 300 ms, and a flush writes at once', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const disk = diskOf({ main: sample });
  const keep = createKeep(disk, () => today);
  let told = 0;
  keep.subscribe(() => { told += 1; });
  const first = keep.get();
  assert.equal(keep.get(), first, 'the same until something changes');
  keep.set({ name: 'a' });
  t.mock.timers.tick(200);
  keep.set({ rest: 0 });
  assert.equal(disk.writes, 0);
  assert.equal(told, 2);
  t.mock.timers.tick(100); // 300 after the first: a steady stream of changes does not hold the write back
  assert.equal(disk.writes, 1);
  assert.equal(JSON.parse(disk.files.main).rest, 0);
  assert.equal(JSON.parse(disk.files.main).name, 'a');

  keep.set({ name: 'b' });
  keep.flush();
  assert.equal(disk.writes, 2);
  keep.flush();
  t.mock.timers.tick(1000);
  assert.equal(disk.writes, 2, 'nothing to write');
});

test('a disk that refuses does not stop the app', (t) => {
  t.mock.method(console, 'warn', () => {});
  const refuses = () => { throw new Error('full'); };
  const keep = createKeep({ texts: () => [sample], putAside: refuses, write: refuses, erase: refuses }, () => today);
  keep.set({ name: 'a' });
  keep.flush();
  keep.erase();
  assert.equal(keep.get().name, '');
});

test('erased, nothing of before comes back', () => {
  const disk = diskOf({ main: sample, aside: sample });
  const keep = createKeep(disk, () => today);
  keep.set({ name: 'a' });
  keep.erase();
  assert.deepEqual(keep.get(), fresh(today));
  assert.equal(disk.files.before, undefined);
  assert.equal(disk.files.aside, undefined);
  assert.deepEqual(createKeep(disk, () => '2027-05-05').get(), fresh(today));
});

// The phone's files, as expo-file-system shows them.
function phone() {
  const files = new Map();
  const done = [];
  class File {
    constructor(...parts) { this.name = parts.at(-1); }
    get exists() { return files.has(this.name); }
    textSync() { return files.get(this.name); }
    write(text) { done.push(`write ${this.name}`); files.set(this.name, text); }
    moveSync(to, options) {
      assert.equal(options.overwrite, true);
      done.push(`move ${this.name} ${to.name}`);
      files.set(to.name, files.get(this.name));
      files.delete(this.name);
    }
    delete() { files.delete(this.name); }
  }
  return { files, done, module: { File, Paths: { document: '/documents' } } };
}

test('on a phone the save is written aside and then moved over', () => {
  const { files, done, module } = phone();
  const load = Module._load;
  const nowhere = { phone: { privateFolder: () => null } };
  Module._load = (request, ...rest) => (request === 'expo-file-system' ? module : request === '../phone' ? nowhere : load(request, ...rest));
  const { disk } = require('../src/keep/disk.ts');
  Module._load = load;

  disk.write('one');
  assert.deepEqual(done, ['write keep.json.new', 'move keep.json.new keep.json']);
  disk.putAside('one');
  disk.write('two');
  assert.deepEqual(disk.texts(), ['two', null, 'one']);
  disk.erase();
  assert.equal(files.size, 0);
});

test('a browser that refuses its storage still runs, and of the same page twice the older one keeps nothing more', () => {
  const heard = {};
  let anew = 0;
  globalThis.window = { addEventListener: (name, does) => { heard[name] = does; }, location: { reload() { anew += 1; } } };
  globalThis.document = { hidden: true, addEventListener: (name, does) => { heard[name] = does; } };
  const { disk } = require('../src/keep/disk.web.ts');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  assert.deepEqual(disk.texts(), []);
  disk.write('one');
  disk.erase();
  const held = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => held.get(key) ?? null, setItem: (key, value) => held.set(key, value), removeItem: (key) => held.delete(key),
  } });
  disk.write('two');
  assert.deepEqual(disk.texts(), ['two']);

  heard.storage({ key: 'something else' });
  disk.write('three');
  held.set('bream-app-keep', 'newer'); // written by the other one
  heard.storage({ key: 'bream-app-keep' });
  disk.write('four');
  assert.deepEqual(disk.texts(), ['newer']);
  heard.visibilitychange();
  assert.equal(anew, 0); // it is still behind the other one
  document.hidden = false;
  heard.visibilitychange();
  assert.equal(anew, 1);
  for (const name of ['localStorage', 'window', 'document']) delete globalThis[name];
});
