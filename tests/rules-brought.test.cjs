// Which drawing the end of a walk is about.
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

const { brought, unfinished } = require('../src/rules/brought.ts');

const PRICES = { house: 3000, moulin: 6000, puits: 2000, phare: 8000 };
const piece = (id, paint, order) => ({ id, x: order, y: 0, paint, order });
const house = piece('house', 3000, 0);

test('a walk keeps the paint of what is not whole; half a step short is whole', () => {
  assert.deepEqual(unfinished([house, piece('moulin', 700, 1), piece('puits', 1999.7, 2), piece('phare', 0, 3)], PRICES), { 1: 700, 3: 0 });
});

test('the one being painted is the oldest unfinished one, from its paint at the start', () => {
  const pieces = [house, piece('phare', 0, 2), piece('moulin', 2500, 1)];
  assert.deepEqual(brought(pieces, { 1: 700, 2: 0 }, PRICES), { id: 'moulin', order: 1, from: 700, to: 2500, price: 6000, whole: false });
});

test('the one the walk finished comes before the one being painted, and the later of two', () => {
  const two = [house, piece('moulin', 6000, 1), piece('phare', 40, 2)];
  assert.deepEqual(brought(two, { 1: 5000, 2: 0 }, PRICES), { id: 'moulin', order: 1, from: 5000, to: 6000, price: 6000, whole: true });
  const both = [house, piece('moulin', 6000, 1), piece('puits', 2000, 2), piece('phare', 40, 3)];
  assert.equal(brought(both, { 1: 5000, 2: 0, 3: 0 }, PRICES).id, 'puits');
});

test('what was whole before the walk is not its doing', () => {
  assert.equal(brought([house, piece('moulin', 900, 1)], { 1: 100 }, PRICES).id, 'moulin');
  assert.equal(brought([house, piece('puits', 2000, 1)], {}, PRICES), null);
});

test('one that was placed on the way starts from nothing, painted whole or not', () => {
  assert.deepEqual(brought([house, piece('puits', 500, 1)], {}, PRICES), { id: 'puits', order: 1, from: 0, to: 500, price: 2000, whole: false });
  const placed = [house, piece('moulin', 6000, 1), piece('puits', 2000, 2)];
  assert.deepEqual(brought(placed, { 1: 4000 }, PRICES), { id: 'puits', order: 2, from: 0, to: 2000, price: 2000, whole: true });
});

test('steps that have not been poured yet count, oldest drawing first', () => {
  const pieces = [house, piece('moulin', 5800, 1), piece('phare', 0, 2)];
  assert.deepEqual(brought(pieces, { 1: 5000, 2: 0 }, PRICES, 500), { id: 'moulin', order: 1, from: 5000, to: 6000, price: 6000, whole: true });
  assert.equal(brought(pieces, { 1: 5000, 2: 0 }, PRICES, 150).to, 5950);
});

test('of a walk from before the paint was kept only the one being painted is known, without where it began', () => {
  assert.deepEqual(brought([house, piece('moulin', 900, 1)], undefined, PRICES), { id: 'moulin', order: 1, from: null, to: 900, price: 6000, whole: false });
  assert.equal(brought([house], undefined, PRICES), null);
});

test('with several houses it is about the one that was painted', () => {
  const second = piece('house', 2300, 1);
  assert.deepEqual(unfinished([house, second, piece('house', 0, 2)], PRICES), { 1: 2300, 2: 0 });
  assert.deepEqual(brought([house, { ...second, paint: 2900 }, piece('house', 0, 2)], { 1: 2300, 2: 0 }, PRICES), { id: 'house', order: 1, from: 2300, to: 2900, price: 3000, whole: false });
  assert.deepEqual(brought([house, { ...second, paint: 3000 }, piece('house', 50, 2)], { 1: 2300, 2: 0 }, PRICES), { id: 'house', order: 1, from: 2300, to: 3000, price: 3000, whole: true });
});

test('no drawing: the steps went into the reserve', () => {
  assert.equal(brought([], {}, PRICES, 500), null);
});
