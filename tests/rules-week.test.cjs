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

const { addDays, daysFrom } = require('../src/rules/day.ts');

const dayAt = (date, steps, metres = null) => ({ date, steps, metres, floors: null, minutes: null, kcal: null });
// Days from `from` on, one for each number of steps.
const walk = (from, list) => list.map((steps, i) => dayAt(addDays(from, i), steps));
const tenYears = daysFrom('2016-12-27', '2026-12-26').map((date, i) => dayAt(date, 3000 + (i % 11) * 900, 2000));
// The quickest of five runs, so that a busy machine does not count.
const quickest = (run) => Math.min(...Array.from({ length: 5 }, () => {
  const start = process.hrtime.bigint();
  run();
  return Number(process.hrtime.bigint() - start) / 1e6;
}));

const { weekOf } = require('../src/rules/week.ts');
const { streakOf } = require('../src/rules/streak.ts');

const today = '2026-12-26'; // a Saturday
const goals = [{ from: '2026-11-02', steps: 5000 }];
const states = (week) => week.days.map((day) => day.state);

test('a week shows what was reached, what a rest day covers, what stays open, and keeps the days to come apart', () => {
  const week = weekOf({ today, goals, rest: 2, days: walk('2026-12-21', [5000, 4999, null, 0, 30000, 100]) });
  assert.deepEqual(week.days.map((day) => day.day), daysFrom('2026-12-21', '2026-12-27'));
  assert.deepEqual(states(week), ['reached', 'open', 'rest', 'rest', 'reached', 'today', 'future']);
  assert.deepEqual([week.wanted, week.done, week.full], [5, 2, false]);
});

test('today counts as soon as its goal is reached', () => {
  const week = weekOf({ today, goals, rest: 2, days: walk('2026-12-21', [6000, 6000, 6000, 6000, 0, 5000]) });
  assert.equal(week.days[5].state, 'reached');
  assert.deepEqual([week.done, week.full], [5, true]);
});

test('the days wanted are seven less the rest days, of which there are at most five', () => {
  for (const [rest, wanted] of [[0, 7], [2, 5], [5, 2], [6, 2], [-1, 7]]) {
    assert.equal(weekOf({ today, goals, rest, days: [] }).wanted, wanted);
  }
});

test('the week of the first goal is looked at as a whole, the days before it not at all', () => {
  const week = weekOf({ today, goals: [{ from: '2026-12-24', steps: 5000 }], rest: 2, days: walk('2026-12-21', [9000, 9000, 9000, 9000, 100]) });
  assert.deepEqual(states(week), ['reached', 'reached', 'reached', 'reached', 'rest', 'today', 'future']);
  assert.equal(week.done, 4);
  const before = weekOf({ today: '2026-12-20', goals: [{ from: '2026-12-24', steps: 5000 }], rest: 2, days: walk('2026-12-14', [9000, 9000]) });
  assert.deepEqual(states(before).slice(0, 2), ['before', 'before']);
});

test('without a goal nothing is reached and nothing is missed', () => {
  const week = weekOf({ today, goals: [], rest: 2, days: walk('2026-12-21', [9000, 9000]) });
  assert.deepEqual(states(week), ['before', 'before', 'before', 'before', 'before', 'today', 'future']);
});

test('a goal changed in the middle of a week judges each day by its own', () => {
  const changed = [{ from: '2026-11-02', steps: 5000 }, { from: '2026-12-23', steps: 8000 }];
  const week = weekOf({ today, goals: changed, rest: 2, days: walk('2026-12-21', [6000, 6000, 6000, 8000, 7999]) });
  assert.deepEqual(states(week).slice(0, 5), ['reached', 'reached', 'rest', 'reached', 'rest']);
});

test('a rest day covers what the series passes over: seen from today, as many in a week as there are rest days', () => {
  const list = [100, 6000, 100, 100, 100, 6000];
  const of = (rest) => states(weekOf({ today, goals, rest, days: walk('2026-12-21', list) })).slice(0, 5);
  assert.deepEqual(of(2), ['open', 'reached', 'open', 'rest', 'rest']);
  assert.deepEqual(of(0), ['open', 'reached', 'open', 'open', 'open']);
  assert.deepEqual(of(5), ['rest', 'reached', 'rest', 'rest', 'rest']);
  // Today is not over: it takes no rest day. Nor do the days before a goal.
  assert.equal(states(weekOf({ today, goals, rest: 2, days: walk('2026-12-21', list) }))[5], 'reached');
  assert.equal(states(weekOf({ today: '2026-12-20', goals: [{ from: '2026-12-24', steps: 5000 }], rest: 2, days: [] }))[6], 'today');
});

test('the moons and the series say the same: the series ends at the first day of the week that nothing covers', () => {
  // A whole week before, with the goal on every day; then Monday without, Tuesday with, three days without, and today with.
  const asked = { today, goals, rest: 2, days: walk('2026-12-14', [...Array(7).fill(6000), 100, 6000, 100, 100, 100, 6000]) };
  assert.deepEqual(states(weekOf(asked)).slice(0, 6), ['open', 'reached', 'open', 'rest', 'rest', 'reached']);
  assert.equal(streakOf(asked), 1);
  // With a third rest day it goes through Wednesday and counts Tuesday too; Monday is open still.
  assert.deepEqual(states(weekOf({ ...asked, rest: 3 })).slice(0, 3), ['open', 'reached', 'rest']);
  assert.equal(streakOf({ ...asked, rest: 3 }), 2);
  assert.equal(streakOf({ ...asked, rest: 4 }), 9);
});

test('ten years of history take less than 20 ms', () => {
  const long = { today, goals: [{ from: '2016-12-27', steps: 3000 }], rest: 2, days: tenYears };
  assert.ok(quickest(() => weekOf(long)) < 20);
});
