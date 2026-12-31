// What the iPhone's walker does between the screens and modules/bream-walk (src/walk/phoneWalker.ts).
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

const { phoneWalker } = require('../src/walk/phoneWalker.ts');

test('a walk that ends before it began is not handed to Health, which would end the app', async () => {
  const handed = [];
  const native = { save: async (walk) => { handed.push(walk.id); return true; }, addListener: () => ({ remove() {} }) };
  const walker = phoneWalker(native);
  assert.equal(await walker.save({ id: 'back', start: 2000, end: 1000 }), false);
  assert.equal(await walker.save({ id: 'none', start: 2000, end: 2000 }), true); // ended where it began
  assert.deepEqual(handed, ['none']);
});

test('whoever asks at the same moment shares one reading of the walk; what is new, and a little later, is read anew', async (t) => {
  let [read, now, changed, phase] = [0, 1000, null, 'none'];
  t.mock.method(performance, 'now', () => now);
  const native = {
    read: () => { read += 1; return { phase, start: 1, seconds: now, metres: 0, steps: read, route: [] }; },
    begin: async () => { phase = 'on'; },
    addListener: (_, listener) => { changed = listener; return { remove() {} }; },
  };
  const walker = phoneWalker(native);
  await null; // the weighing
  await null;
  for (let i = 0; i < 10; i += 1) walker.get();
  assert.equal(read, 1);
  assert.equal(walker.get(), walker.get());
  await walker.begin(false);
  assert.equal(walker.get().phase, 'on'); // the clock stands still, but something was done
  changed();
  assert.equal(walker.get().steps, 3);
  now += 200;
  assert.equal(walker.get().seconds, 1200);
});
