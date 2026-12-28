const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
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

const { createKeep } = require('../src/keep/store.ts');
const { createIsland } = require('../src/game/islandStore.ts');

const state = { pieces: [{ id: 'house', x: 0, y: 0, paint: 100, order: 1 }], bank: 5, walked: 100, seen: true, linked: false, finger: false,
  evening: false, big: false, book: null, who: [], places: 4 };
const png = (text) => `data:image/png;base64,${text}`;
const lies = { x: 5, y: 6, w: 256, h: 305, unit: 2.7 };
const picture = (text, evening = false) => ({ type: 'picture', uri: png(text), w: 720, h: 800, evening, lies });

// A save on a disk that outlasts a start of the app, and a place for pictures.
function app(disk = { main: null }, held = new Map(), evening = undefined) {
  const keep = createKeep({
    texts: () => [disk.main], putAside: () => {}, write: (text) => { disk.main = text; }, erase: () => { disk.main = null; },
  }, () => '2026-12-26');
  const pictures = {
    keep: (at, data) => held.set(at, data),
    uri: (at) => (held.has(at) ? `file:///island-${at}.png` : null),
    forget: (but = []) => { for (const at of held.keys()) if (!but.includes(at)) held.delete(at); },
  };
  let now = 1000;
  return { keep, island: createIsland(keep, pictures, () => now, evening), tick: (ms) => { now += ms; }, disk, held };
}

test('the island and its picture are there at the next start', () => {
  const first = app();
  assert.deepEqual(first.island.get(), { state: null, picture: null });
  first.island.hear({ type: 'island', island: state });
  first.island.hear(picture('AAAA'));
  first.keep.flush();
  const next = app(first.disk, first.held).island.get();
  assert.deepEqual(next.state, state);
  assert.deepEqual(next.picture, { uri: 'file:///island-1000.png', w: 720, h: 800, evening: false, lies, at: 1000 });
});

test('a new picture has a new name, and the old one goes after the save names the new one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { island, held, disk } = app();
  island.hear(picture('AAAA'));
  assert.equal(JSON.parse(disk.main).shots[0].at, 1000, 'written without waiting');
  island.hear(picture('BBBB')); // the same millisecond
  assert.deepEqual([...held], [[1001, png('BBBB')]]);
  assert.equal(island.get().picture.uri, 'file:///island-1001.png');
});

test('there is a picture by day and one in the evening, and the one in the light of the island is shown', () => {
  const { island, held } = app();
  island.hear({ type: 'island', island: state });
  island.hear(picture('NIGHT', true));
  assert.equal(island.get().picture.uri, 'file:///island-1000.png', 'better one in another light than none');
  island.hear(picture('DAY'));
  assert.deepEqual([...held.keys()], [1000, 1001]);
  assert.equal(island.get().picture.uri, 'file:///island-1001.png');
  island.hear({ type: 'island', island: { ...state, evening: true } });
  assert.equal(island.get().picture.uri, 'file:///island-1000.png');
  island.hear(picture('LATER', true));
  assert.deepEqual([...held.keys()], [1001, 1002], 'the older one of the same light is gone');
});

test('a start goes by the light outside, until the page has said how it is on the island', () => {
  const first = app();
  first.island.hear({ type: 'island', island: { ...state, evening: true } });
  first.island.hear(picture('NIGHT', true));
  first.island.hear(picture('DAY'));
  first.keep.flush();
  const asked = [];
  const { island } = app(first.disk, first.held, (pieces, at) => { asked.push([pieces.length, at.getTime()]); return false; });
  assert.equal(island.get().state.evening, false, 'it was evening when the app was left, and is morning now');
  assert.equal(island.get().picture.evening, false);
  assert.deepEqual(asked, [[1, 1000]]);
  island.hear({ type: 'island', island: { ...state, evening: true } }); // the menu of the island can make it evening
  assert.equal(island.get().state.evening, true);
  assert.equal(island.get().picture.evening, true);
});

test('what is shown stays the same object until the island changes, and listeners hear of it', () => {
  const { island, keep } = app();
  let heard = 0;
  const stop = island.subscribe(() => { heard += 1; });
  island.hear({ type: 'island', island: state });
  const shown = island.get();
  keep.set({ name: 'a' });
  assert.equal(island.get(), shown);
  island.hear({ type: 'island', island: { ...state, bank: 9 } });
  assert.notEqual(island.get(), shown);
  assert.equal(island.get().state.bank, 9);
  assert.equal(heard, 3);
  stop();
});

test('other messages and broken ones change nothing', () => {
  const { island, held } = app();
  island.hear({ type: 'island', island: state });
  const shown = island.get();
  for (const message of [
    { type: 'ready' }, { type: 'there' }, { type: 'island' }, { type: 'island', island: 'x' }, { type: 'picture' },
    { ...picture('AAAA'), uri: 'https://example.com/a.png' }, { ...picture('AAAA'), w: 0 },
  ]) island.hear(message);
  assert.equal(island.get(), shown);
  assert.equal(held.size, 0);
});

test('a picture that cannot be kept leaves the old one', (t) => {
  t.mock.method(console, 'warn', () => {});
  const { keep } = app();
  const island = createIsland(keep, { keep: () => { throw new Error('full'); }, uri: () => null, forget: () => assert.fail('nothing is removed') });
  island.hear(picture('AAAA'));
  assert.deepEqual(keep.get().shots, []);
});

test('forgotten, neither state nor picture stays', () => {
  const { island, held, disk } = app();
  island.hear({ type: 'island', island: state });
  island.hear(picture('AAAA'));
  island.forget();
  assert.deepEqual(island.get(), { state: null, picture: null });
  assert.equal(held.size, 0);
  assert.equal(JSON.parse(disk.main).island, null);
});

test('on a phone the picture is a PNG file of its own in the documents', () => {
  const files = new Map([['keep.json', '{}']]);
  class File {
    constructor(...parts) { this.name = parts.at(-1); this.uri = `file:///documents/${this.name}`; }
    get exists() { return files.has(this.name); }
    write(text, options) { assert.equal(options.encoding, 'base64'); files.set(this.name, text); }
    delete() { files.delete(this.name); }
  }
  const module = { File, Paths: { document: { list: () => [...files.keys()].map((name) => new File(name)) } } };
  const load = Module._load;
  Module._load = (request, ...rest) => (request === 'expo-file-system' ? module : load(request, ...rest));
  const { pictures } = require('../src/game/pictureFile.ts');
  Module._load = load;

  pictures.keep(1, png('AAAA'));
  pictures.keep(2, png('BBBB'));
  assert.equal(files.get('island-2.png'), 'BBBB');
  assert.equal(pictures.uri(2), 'file:///documents/island-2.png');
  assert.equal(pictures.uri(3), null);
  pictures.keep(3, png('CCCC'));
  pictures.forget([2, 3]);
  assert.deepEqual([...files.keys()], ['keep.json', 'island-2.png', 'island-3.png']);
  pictures.forget();
  assert.deepEqual([...files.keys()], ['keep.json']);
});

test('in a browser a picture that does not fit in the storage is shown all the same, as long as the page is open', () => {
  let full = false;
  // As in a browser, what is kept is there as properties of its own.
  const storage = Object.create({
    getItem(key) { return Object.hasOwn(this, key) ? this[key] : null; },
    setItem(key, value) { if (full) throw new Error('QuotaExceededError'); this[key] = value; },
    removeItem(key) { delete this[key]; },
  });
  storage['bream-app-keep'] = 'the save';
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  const load = () => {
    delete require.cache[require.resolve('../src/game/pictureFile.web.ts')];
    return require('../src/game/pictureFile.web.ts').pictures;
  };
  const pictures = load();
  pictures.keep(1, png('AAAA'));
  assert.equal(load().uri(1), png('AAAA'), 'there at the next start');
  full = true;
  pictures.keep(2, png('BBBB'));
  assert.equal(pictures.uri(2), png('BBBB'));
  assert.equal(load().uri(2), null);
  full = false;
  pictures.keep(3, png('CCCC'));
  pictures.forget([1, 3]);
  assert.deepEqual([pictures.uri(2), load().uri(1), load().uri(3)], [null, png('AAAA'), png('CCCC')]);
  pictures.forget();
  assert.deepEqual(Object.keys(storage), ['bream-app-keep']);
  delete globalThis.localStorage;
});
