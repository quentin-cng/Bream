// The words of Progrès that depend on a number: the comparison with the stretch before, the days with the goal, the minutes of a week.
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

const w = require('../src/places/progress/words.ts').wordsProgress('Apple Santé');
const { steps } = require('../src/numbers.ts');
const { weekOf } = require('../src/rules/week.ts');

// The space that does not break is written _ here, so that it can be seen.
const hard = (text) => text.replaceAll('_', '\u00a0');

test('the average against the stretch before: more, less, the same', () => {
  assert.deepEqual(w.against(1240, steps, 'month', false), { text: hard('1_240 de plus que le mois passé'), way: 'up' });
  assert.deepEqual(w.against(-31, steps, 'week', false), { text: '31 de moins que la semaine passée', way: 'down' });
  assert.deepEqual(w.against(0, steps, 'week', false), { text: 'Comme la semaine passée', way: null });
  assert.deepEqual(w.against(0.4, steps, 'year', false), { text: 'Comme l’année passée', way: null }, 'written the same is the same');
  assert.deepEqual(w.against(-31, steps, 'week', true), { text: '31 de moins que la semaine d’avant', way: 'down' });
  assert.equal(w.against(5, steps, 'day', true).text, '5 de plus que la veille');
});

test('the average says that today is left out when today lies in the stretch', () => {
  const left = 'Moyenne par jour, sans aujourd’hui';
  assert.equal(w.average('2026-12-21', '2026-12-27', '2026-12-26'), left);
  assert.equal(w.average('2026-12-21', '2026-12-27', '2026-12-21'), left);
  assert.equal(w.average('2026-12-21', '2026-12-27', '2026-12-27'), left);
  assert.equal(w.average('2026-12-14', '2026-12-20', '2026-12-26'), 'Moyenne par jour');
});

test('the days with the goal of a week are counted as the first screen counts them', () => {
  const day = (date, walked) => ({ date, steps: walked, metres: null, floors: null, minutes: null, kcal: null });
  const days = [day('2026-12-21', 7000), day('2026-12-22', 100), day('2026-12-23', 6500), day('2026-12-24', 0)];
  const asked = { today: '2026-12-24', days, goals: [{ from: '2026-12-01', steps: 6000 }] };
  const { done, wanted } = weekOf({ ...asked, rest: 2 });
  assert.equal(w.goalDaysOf(done, wanted), '2 sur 5');
  assert.equal(w.goalDaysOf(done, weekOf({ ...asked, rest: 0 }).wanted), '2 sur 7');
  assert.equal(w.goalDaysOf(5, 5), '5 sur 5');
  assert.equal(w.goalDaysOf(6, 5), hard('6_jours'), 'more than a week asks for is not said « sur »');
  assert.equal(w.goalDaysOf(14, null), hard('14_jours'));
  assert.equal(w.goalDaysOf(1, null), hard('1_jour'));
});

test('the minutes of a week against the 150 that are advised', () => {
  assert.deepEqual(w.advised(149), { done: false, text: 'L’OMS en conseille 150' });
  assert.deepEqual(w.advised(150), { done: true, text: 'Les 150 conseillées sont faites' });
  assert.deepEqual(w.advised(151), { done: true, text: 'Les 150 conseillées sont faites' });
});

test('the longest series is told as days in a row', () => {
  assert.equal(w.records.days(12), hard('12_jours de suite'));
  assert.equal(w.records.days(1), hard('1_jour de suite'));
});
