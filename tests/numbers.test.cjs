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

const { steps, inFull, short, distance, duration, clock, dayName, longDay, monthName, letterOf, plural } = require('../src/numbers.ts');
const { daysFrom } = require('../src/rules/day.ts');

// The space that does not break is written _ here, so that it can be seen.
const hard = (text) => text.replaceAll('_', '\u00a0');

test('steps are whole, in threes held together by a space that does not break', () => {
  const table = [[0, '0'], [7.9, '7'], [999, '999'], [1000, '1_000'], [6240, '6_240'], [30000, '30_000'], [1234567, '1_234_567']];
  for (const [n, text] of table) assert.equal(steps(n), hard(text));
});

test('on a small card a large number is short, and never more than was counted', () => {
  const table = [[0, '0'], [9999, '9_999'], [10000, '10_k'], [512999, '512_k'], [999999, '999_k'], [1000000, '1_M'], [1299999, '1,2_M'], [12345678, '12,3_M']];
  for (const [n, text] of table) assert.equal(short(n), hard(text), `${n}`);
});

test('a distance is in metres down to tens under 1 km, then in kilometres with one decimal, rounded down', () => {
  const table = [[0, '0_m'], [9, '0_m'], [859.9, '850_m'], [999.9, '990_m'], [1000, '1,0_km'], [4299, '4,2_km'], [4200, '4,2_km'], [1234567, '1_234,5_km']];
  for (const [metres, text] of table) assert.equal(distance(metres), hard(text), `${metres}`);
});

test('a duration is in minutes, from an hour on in hours and two figures of minutes', () => {
  const table = [[0, '0_min'], [32.9, '32_min'], [59, '59_min'], [60, '1_h_00'], [65, '1_h_05'], [600, '10_h_00']];
  for (const [minutes, text] of table) assert.equal(duration(minutes), hard(text), `${minutes}`);
});

test('a time of day is written as the French do', () => {
  assert.equal(clock(18, 0), hard('18_h_00'));
  assert.equal(clock(0, 5), hard('0_h_05'));
});

test('a near day is named by its place in the week, an older one by its date, with the year when it is another', () => {
  const today = '2026-12-26';
  const table = [
    ['2026-12-26', 'aujourd’hui'], ['2026-12-25', 'hier'], ['2026-12-24', 'jeudi 24'], ['2026-12-20', 'dimanche 20'],
    ['2026-12-19', '19 déc.'], ['2026-09-01', '1er sept.'], ['2025-12-26', '26 déc. 2025'], ['2026-12-28', '28 déc.'],
  ];
  for (const [day, text] of table) assert.equal(dayName(day, today), text, day);
});

test('yesterday is yesterday across the new year, and 29 February has its name', () => {
  assert.equal(dayName('2026-12-31', '2027-01-01'), 'hier');
  assert.equal(dayName('2026-12-29', '2027-01-01'), 'mardi 29');
  assert.equal(dayName('2028-02-29', '2028-03-10'), '29 févr.');
});

test('the French names are written out, the first of a month as 1er', () => {
  assert.equal(longDay('2026-12-26'), 'samedi 26 décembre');
  assert.equal(longDay('2027-01-01'), 'vendredi 1er janvier');
  assert.equal(monthName('2026-08-15'), 'août');
  assert.deepEqual(daysFrom('2026-12-21', '2026-12-27').map(letterOf), ['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  assert.equal(new Set(daysFrom('2026-01-01', '2026-12-31').map(monthName)).size, 12);
});

test('0 and 1 take the singular, from 2 on the plural', () => {
  assert.deepEqual([0, 1, 2, 30000].map((n) => plural(n, 'jour', 'jours')), ['jour', 'jour', 'jours', 'jours']);
});

test('a count in full is written out, from a million on in millions, and never more than was counted', () => {
  const table = [[0, ['0', '']], [512400, ['512_400', '']], [999999, ['999_999', '']], [1000000, ['1', 'million']], [1999999, ['1,9', 'million']], [2000000, ['2', 'millions']], [2399999, ['2,3', 'millions']]];
  for (const [n, [figures, unit]] of table) assert.deepEqual(inFull(n), [hard(figures), unit], `${n}`);
});
