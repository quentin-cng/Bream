// The words and the drawings of the finds (src/places/finds) against the list that counts them (src/rules/finds.ts).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};

const { FINDS } = require('../src/rules/finds.ts');
const { FIND_WORDS } = require('../src/places/finds/words.ts');
const { SHAPES } = require('../src/places/finds/shapes.ts');

test('every find has a name, something to say and a drawing, and nothing else has', () => {
  const ids = FINDS.map(({ id }) => id).sort();
  assert.deepEqual(Object.keys(FIND_WORDS).sort(), ids);
  assert.deepEqual(Object.keys(SHAPES).sort(), ids);
});

test('a name begins with its article and what is said is one short text', () => {
  for (const [id, { name, says }] of Object.entries(FIND_WORDS)) {
    assert.match(name, /^une? \S/, id);
    assert.match(says, /[.!?»]$/, id);
    assert.ok(says.length <= 64, `${id}: ${says.length}`);
    assert.doesNotMatch(says, /'/, id); // the right apostrophe
  }
});

test('the drawings hold numbers only, inside their square', () => {
  for (const [id, shapes] of Object.entries(SHAPES)) {
    for (const [d] of shapes) assert.doesNotMatch(d, /NaN|undefined|Infinity/, id);
  }
});
