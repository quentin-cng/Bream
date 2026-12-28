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
require('../modules/bream-island/game/clock.js');
globalThis.window = {};
require('../modules/bream-island/game/pieces.js');
const PIECES = globalThis.PIECES ?? globalThis.window.PIECES;
const { dark, eveningOn } = require('../src/rules/dark.ts');

test('it is dark in the app exactly when it is on the island: every quarter of an hour of two years', () => {
  let nights = 0;
  let moments = 0;
  for (let at = new Date(2026, 0, 1).getTime(); at < new Date(2028, 0, 1).getTime(); at += 15 * 60000) {
    const day = new Date(at);
    assert.equal(dark(day), globalThis.Clock.dark(day), String(day));
    nights += dark(day);
    moments += 1;
  }
  assert.ok(nights / moments > 0.4 && nights / moments < 0.6);
});

test('evening falls on an island where a drawing of one\'s own has been painted', () => {
  const [noon, night] = [new Date(2026, 11, 26, 12), new Date(2026, 11, 26, 22)];
  const begins = ['grove', 'garden', 'pond'].map((id, order) => ({ id, x: 0, y: order, paint: 99999, order }));
  const on = (piece, at = night) => eveningOn([...begins, ...(piece ? [{ x: 1, y: 1, order: 3, ...piece }] : [])], at, PIECES);
  assert.equal(on(null), false);
  assert.equal(on({ id: 'house', paint: 10 }), false);
  assert.equal(on({ id: 'house', paint: PIECES.find(({ id }) => id === 'house').steps }), true);
  assert.equal(on({ id: 'maison-2', paint: 10 }), true, 'the house it grew from was painted');
  assert.equal(on({ id: 'maison-2', paint: 10 }, noon), false);
  assert.equal(on({ id: 'gone', paint: 99999 }), false, 'a piece this version does not know');
});
