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
