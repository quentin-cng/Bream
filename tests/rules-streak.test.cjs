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

const { addDays } = require('../src/rules/day.ts');
const { streakOf } = require('../src/rules/streak.ts');

// 2026-12-07 is a Monday. '#' the goal, '.' less, ' ' nothing to be seen.
const from = '2026-12-07';
const walk = (marks) => [...marks].map((mark, i) => ({
  date: addDays(from, i), steps: mark === '#' ? 6000 : mark === '.' ? 2000 : null, metres: null, floors: null, minutes: null, kcal: null,
}));
const streak = (marks, { rest = 2, goals = [{ from, steps: 6000 }] } = {}) =>
  streakOf({ today: addDays(from, marks.length - 1), days: walk(marks), goals, rest });

test('counts the days with the goal, back from today', () => {
  assert.equal(streak('#'), 1);
  assert.equal(streak('#####'), 5);
  assert.equal(streak('#######' + '#######' + '##'), 16);
});

test('a today without the goal is not over: it neither counts nor ends anything', () => {
  assert.equal(streak('####.'), 4);
  assert.equal(streak('.'), 0);
  assert.equal(streak('#..' + '.', { rest: 2 }), 1); // two missed, today open
});

test('two days without are free in a week, the third ends the series', () => {
  assert.equal(streak('###..##' + '#'), 6);
  assert.equal(streak('#######' + '#.#.###'), 12);
  assert.equal(streak('#######' + '#.#.#.#'), 3); // seen from today the first one is one too many
});

test('each week, Monday to Sunday, has its own two', () => {
  assert.equal(streak('#####..' + '..#####'), 10);
  assert.equal(streak('####...' + '#######'), 7);
});

test('the walker says how many days are free', () => {
  assert.equal(streak('##.####', { rest: 0 }), 4);
  assert.equal(streak('##.####', { rest: 1 }), 6);
  assert.equal(streak('#.....#' + '#', { rest: 5 }), 3);
});

test('a day of which nothing is to be seen is a day without', () => {
  assert.equal(streak('### ###'), 6);
  assert.equal(streak('#   ###'), 3);
});

test('there is no series before the first goal, and an older goal holds for its own days', () => {
  assert.equal(streak('#######', { goals: [] }), 0);
  assert.equal(streak('#######' + '###', { goals: [{ from: addDays(from, 7), steps: 6000 }] }), 3);
  // From the Monday of the week in which the first goal was chosen.
  assert.equal(streak('#######' + '###', { goals: [{ from: addDays(from, 9), steps: 6000 }] }), 3);
  assert.equal(streak('.......' + '###', { goals: [{ from, steps: 1500 }, { from: addDays(from, 7), steps: 6000 }] }), 10);
});

test('ten years are counted in a moment', () => {
  const today = '2026-12-26';
  const days = Array.from({ length: 3653 }, (_, i) => ({ date: addDays(today, i - 3652), steps: 7000, metres: null, floors: null, minutes: null, kcal: null }));
  const start = process.hrtime.bigint();
  assert.equal(streakOf({ today, days, goals: [{ from: days[0].date, steps: 6000 }], rest: 2 }), days.length);
  assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 400);
});
