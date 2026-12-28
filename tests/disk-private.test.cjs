// What Health says lies where no backup takes it (src/keep/disk.ts, src/walk/disk.ts), tried over a false disk and a false phone.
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

let files;
let apart;
class File {
  constructor(folder, name) { this.path = `${folder}/${name}`; }
  get exists() { return files.has(this.path); }
  textSync() { return files.get(this.path); }
  write(value) { files.set(this.path, value); }
  moveSync(to) { files.set(to.path, files.get(this.path)); files.delete(this.path); }
  delete() { files.delete(this.path); }
}
const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'expo-file-system') return { File, Paths: { document: 'documents' } };
  if (request === '../phone') return { phone: { privateFolder: () => apart } };
  return load.call(this, request, ...rest);
};

const { createKeep } = require('../src/keep/store.ts');

// The app started anew, over the files that are there.
function start(folder = 'private') {
  apart = folder;
  for (const name of ['../src/keep/disk.ts', '../src/walk/disk.ts']) delete require.cache[require.resolve(name)];
  return { keep: require('../src/keep/disk.ts').disk, walks: require('../src/walk/disk.ts').disk };
}
const today = '2027-02-01';
const open = (folder) => createKeep(start(folder).keep, () => today);
const read = (path) => JSON.parse(files.get(path));

const health = { body: { born: 1990, cm: 170 }, weight: { on: true, aim: 2, hidden: false }, weighings: [{ at: 5, kg: 70 }] };
const filled = () => {
  files = new Map();
  const keep = open();
  keep.set({ name: 'Camille', ...health });
  keep.flush();
  return keep;
};

test('weight, body and weighings lie in the private folder, the rest in the documents, and the store sees one save', () => {
  filled();
  const rest = read('documents/keep.json');
  assert.equal(rest.name, 'Camille');
  for (const key of ['body', 'weight', 'weighings']) assert.equal(key in rest, false, key);
  assert.deepEqual(read('private/health.json'), health);
  const again = open().get();
  assert.deepEqual([again.name, again.body, again.weight, again.weighings], ['Camille', health.body, health.weight, health.weighings]);
  for (const path of files.keys()) if (path.startsWith('documents/')) assert.doesNotMatch(files.get(path), /weighings|"born"/, path);
});

test('a file that is broken or missing never takes the other with it', () => {
  filled();
  files.set('documents/keep.json', '{"v":1,"na');
  files.delete('documents/keep.json.before');
  let save = open().get();
  assert.deepEqual([save.name, save.weighings], ['', health.weighings]);

  filled();
  files.set('private/health.json', '{"bo');
  files.delete('private/health.json.before');
  save = open().get();
  assert.deepEqual([save.name, save.weighings], ['Camille', []]);

  filled();
  open().get(); // a start puts both aside
  files.delete('private/health.json');
  assert.deepEqual(open().get().weighings, health.weighings);
});

test('a save from before, with everything in keep.json, is read whole', () => {
  files = new Map([['documents/keep.json', JSON.stringify({ name: 'Camille', ...health })]]);
  const save = open().get();
  assert.deepEqual([save.name, save.weighings, save.body], ['Camille', health.weighings, health.body]);
});

test('« Tout effacer » leaves nothing of either file', () => {
  const keep = filled();
  keep.erase();
  for (const value of files.values()) assert.doesNotMatch(value, /Camille|1990|"kg"/);
});

test('the walks lie in the private folder; a phone without one keeps everything in its documents', () => {
  files = new Map();
  start().walks.write('{"walks":[]}');
  assert.deepEqual([...files.keys()], ['private/walks.json']);
  files = new Map();
  const { keep, walks } = start(null);
  walks.write('{}');
  keep.write(JSON.stringify(health));
  assert.deepEqual([...files.keys()].sort(), ['documents/health.json', 'documents/keep.json', 'documents/walks.json']);
});
