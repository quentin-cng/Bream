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

const { amountOn, byDay } = require('../src/rules/count.ts');

const TODAY = '2026-12-26';
const day = (date, more = {}) => ({ date, steps: null, metres: null, floors: null, minutes: null, kcal: null, ...more });

test('a today without any is 0 once another day has some, as the chart has it; a day that is over stays without', () => {
  const days = [day('2026-12-24', { minutes: 12, metres: 300 }), day('2026-12-25', { metres: 900 }), day(TODAY, { metres: 40 })];
  assert.equal(amountOn(days, TODAY, TODAY, 'minutes'), 0);
  assert.equal(byDay(days, TODAY, 'minutes').get(TODAY), 0);
  assert.equal(amountOn(days, '2026-12-25', TODAY, 'minutes'), null);
  assert.equal(amountOn(days, '2026-12-24', TODAY, 'minutes'), 12);
  assert.equal(amountOn(days, TODAY, TODAY, 'metres'), 40);
});

test('what no day has is not known, and not 0', () => {
  const days = [day('2026-12-25', { steps: 9 }), day(TODAY)];
  assert.equal(amountOn(days, TODAY, TODAY, 'kcal'), null);
  assert.equal(amountOn(days, TODAY, TODAY, 'floors'), null);
});
