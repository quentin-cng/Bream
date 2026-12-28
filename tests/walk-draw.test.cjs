// What is told of a walk and how its way is drawn.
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

const { fit, smooth, spiral, spotsOf } = require('../src/walk/draw.ts');
const { hourOf, kcalOf, pace, timer } = require('../src/walk/facts.ts');

test('a walk is called after the hour it began', () => {
  const hour = (h, m = 0) => hourOf(new Date(2026, 11, 26, h, m).getTime());
  assert.deepEqual([hour(5), hour(10, 59), hour(11), hour(13, 59), hour(14), hour(17, 59), hour(18), hour(0), hour(4, 59)],
    ['morning', 'morning', 'noon', 'noon', 'afternoon', 'afternoon', 'evening', 'evening', 'evening']);
});

test('the time as a watch writes it', () => {
  assert.deepEqual([0, 7.9, 754, 3723, -3].map(timer), ['0:00', '0:07', '12:34', '1:02:03', '0:00']);
});

test('the pace is nothing until something was walked', () => {
  assert.equal(pace(600, 840), '11’54');
  assert.deepEqual([pace(600, 49), pace(0, 500), pace(4000, 60)], [null, null, null]);
});

test('energy above rest by the study’s level-ground equation, 70 kg unless told, running counted as at 2 m/s', () => {
  assert.equal(kcalOf(2350, 1800, 80), 98); // the study's own example: 80 kg, 30 minutes at 4.7 km/h, about 100
  assert.equal(kcalOf(1000, 714), 37);
  assert.deepEqual([kcalOf(0, 600), kcalOf(100, 0)], [0, 0]);
  assert.equal(kcalOf(3000, 1000), kcalOf(3000, 1500));
});

test('north is up, one measure in both directions, and a wide margin', () => {
  // 200 m north, then 100 m east
  const spots = fit([[43.6, -30, 0], [43.6018, -30, 1], [43.6018, -29.99876, 2]], 300, 300);
  const [a, b, c] = spots;
  assert.equal(b[1] < a[1], true);
  assert.equal(c[0] > b[0], true);
  assert.ok(Math.abs((a[1] - b[1]) / (c[0] - b[0]) - 2) < 0.02);
  for (const [x, y] of spots) assert.ok(x >= 47 && x <= 253 && y >= 47 && y <= 253, `${x} ${y}`);
});

test('a few steps do not fill the paper', () => {
  const [a, b] = fit([[43.6, -30, 0], [43.60009, -30, 1]], 300, 300); // 10 m
  assert.ok(a[1] - b[1] < 30);
});

test('the line is round and goes from the first point to the last', () => {
  const spots = smooth([[0, 0], [30, 0], [30, 30], [60, 30]]);
  assert.deepEqual([spots[0], spots.at(-1)], [[0, 0], [60, 30]]);
  assert.equal(spots.every(([x, y], i) => !i || Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1]) < 8), true);
});

test('without the place a spiral that grows with the distance and never leaves the paper', () => {
  const long = (spots) => spots.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1]) : 0), 0);
  const all = [0, 100, 1000, 4000, 12000, 40000].map((metres) => spiral(metres, 300, 260));
  for (let i = 1; i < all.length; i += 1) assert.ok(long(all[i]) > long(all[i - 1]), `${i}`);
  for (const spots of all) assert.equal(spots.every(([x, y]) => x > 0 && x < 300 && y > 0 && y < 260 && Number.isFinite(x + y)), true);
  assert.deepEqual(spotsOf([], 1000, 300, 260), all[2]);
  assert.deepEqual(spotsOf([[43.6, -30, 0]], 1000, 300, 260), [[150, 130]]); // one point of the way: the house in the middle, no spiral
});
