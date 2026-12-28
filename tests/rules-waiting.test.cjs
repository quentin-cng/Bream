const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const ts = require('typescript');

process.env.TZ = 'Europe/Paris';
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};

const { waiting, nextPiece } = require('../src/rules/waiting.ts');

// The prices the island really asks.
globalThis.window = {};
require('../modules/bream-island/game/pieces.js');
const prices = Object.fromEntries(globalThis.window.PIECES.map((piece) => [piece.id, piece.steps]));
delete globalThis.window;

const book = { since: new Date(2026, 11, 25).getTime(), counted: 4000 };
const piece = (id, order, paint) => ({ id, x: 0, y: order, paint, order });

test('what waits is what Health has beyond the book, and the bank when a drawing can take it', () => {
  assert.equal(waiting({ total: 5240, book, bank: 300, canTake: true }), 1540);
  assert.equal(waiting({ total: 5240, book, bank: 300, canTake: false }), 1240);
});

test('a total that fell or is not known adds nothing', () => {
  for (const total of [3000, 4000, null, 0]) assert.equal(waiting({ total, book, bank: 0, canTake: true }), 0);
  assert.equal(waiting({ total: null, book, bank: 250, canTake: true }), 250);
});

test('an island that is not linked has only its bank waiting, in whole steps', () => {
  assert.equal(waiting({ total: 9000, book: null, bank: 120.8, canTake: true }), 120);
  assert.equal(waiting({ total: 9000, book: null, bank: 120.8, canTake: false }), 0);
});

test('the app counts as the page does', () => {
  assert.equal(waiting({ total: 4100.9, book, bank: 0, canTake: true }), globalThis.Steps.credit(book, 4100.9).fresh);
});

test('the oldest unfinished drawing is the one being painted', () => {
  const pieces = [piece('house', 5, 0), piece('grove', 0, prices.grove), piece('pond', 4, 500)];
  assert.deepEqual(nextPiece({ pieces, waiting: 0 }, prices), { id: 'pond', missing: 1500, finishes: false });
  assert.deepEqual(nextPiece({ pieces, waiting: 1240 }, prices), { id: 'pond', missing: 260, finishes: false });
});

test('waiting steps that are enough finish the drawing, exactly enough too', () => {
  const pieces = [piece('pond', 0, 500)];
  assert.deepEqual(nextPiece({ pieces, waiting: 1499 }, prices), { id: 'pond', missing: 1, finishes: false });
  assert.deepEqual(nextPiece({ pieces, waiting: 1500 }, prices), { id: 'pond', missing: 0, finishes: true });
  assert.deepEqual(nextPiece({ pieces, waiting: 30000 }, prices), { id: 'pond', missing: 0, finishes: true });
});

test('a part of a step is painted and missing as on the island', () => {
  // Poured in parts: 1402.9999999 of 1500 are 97 to go, not 98, and a bank of 4.9999999 holds five.
  assert.equal(nextPiece({ pieces: [piece('grove', 0, 1402.9999999)], waiting: 0 }, prices).missing, 97);
  assert.equal(waiting({ total: null, book: null, bank: 4.9999999, canTake: true }), 5);
  assert.deepEqual(nextPiece({ pieces: [piece('grove', 0, 1499.6), piece('house', 1, 0)], waiting: 0 }, prices).id, 'house');
  assert.deepEqual(nextPiece({ pieces: [piece('grove', 0, 1000.4)], waiting: 0 }, prices), { id: 'grove', missing: 500, finishes: false });
});

test('a larger house is painted with its own price', () => {
  assert.deepEqual(nextPiece({ pieces: [piece('maison-2', 3, 0)], waiting: 0 }, prices), { id: 'maison-2', missing: 4500, finishes: false });
});

test('with everything painted, or nothing placed, there is no next piece', () => {
  assert.equal(nextPiece({ pieces: [piece('grove', 0, prices.grove)], waiting: 900 }, prices), null);
  assert.equal(nextPiece({ pieces: [], waiting: 900 }, prices), null);
});
