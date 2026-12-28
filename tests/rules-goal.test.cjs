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

const { typicalDay, proposeGoal, shouldPropose, goalOn, reached, cleanGoal } = require('../src/rules/goal.ts');

const today = '2026-12-26'; // a Saturday
const monday = '2026-12-21';
// Four weeks of the same day before `before`.
const steady = (steps, before = today, n = 28) => walk(addDays(before, -n), Array(n).fill(steps));

test('the typical day is the median of the whole days of the last 28', () => {
  assert.equal(typicalDay(walk('2026-12-19', [1000, 9000, 2000, 8000, 3000, 7000, 5000]), today), 5000);
  assert.equal(typicalDay(walk('2026-12-18', [1000, 2000, 3000, 4000, 5001, 6000, 7000, 8000]), today), 4500);
});

test('today and days older than 28 do not count towards the typical day', () => {
  const days = [...walk('2026-11-27', [40000]), ...steady(4000), ...walk(today, [30000])];
  assert.equal(typicalDay(days, today), 4000);
});

test('days with fewer than 100 steps, and empty ones, are no walking days', () => {
  const days = walk('2026-12-12', [0, 99, null, 50, 100, 100, 100, 100, 100, 100, 100, null, 0, 20]);
  assert.equal(typicalDay(days, today), 100);
});

test('fewer than seven walking days say nothing yet', () => {
  assert.equal(typicalDay([], today), null);
  assert.equal(typicalDay(walk('2026-12-23', [5000, 6000, 7000]), today), null);
  assert.equal(typicalDay(steady(5000, today, 6), today), null);
  assert.equal(typicalDay(steady(5000, today, 7), today), 5000);
});

test('the proposal stands a little above the typical day, less so the more one walks', () => {
  const table = [[1200, 1500], [3000, 3500], [4990, 5500], [6000, 6500], [7400, 8000], [9800, 10000], [12000, 12000]];
  for (const [typical, goal] of table) assert.equal(proposeGoal(typical), goal, `${typical}`);
});

test('the proposal is never under 500 nor over what one may write', () => {
  assert.equal(proposeGoal(100), 500);
  assert.equal(proposeGoal(30000), 30000);
  assert.equal(proposeGoal(45000), 40000);
});

test('the goal of a day is the one that held on it', () => {
  const goals = [{ from: '2026-12-01', steps: 4000 }, { from: '2026-12-23', steps: 6000 }, { from: '2026-12-23', steps: 5000 }];
  assert.equal(goalOn('2026-11-29', goals), null);
  assert.equal(goalOn('2026-11-30', goals), 4000); // the Monday of the week in which the first goal began
  assert.equal(goalOn('2026-12-01', goals), 4000);
  assert.equal(goalOn('2026-12-22', goals), 4000);
  assert.equal(goalOn('2026-12-23', goals), 5000); // changed twice on one day: the last one
  assert.equal(goalOn(today, goals), 5000);
  assert.equal(goalOn(today, []), null);
});

test('exactly on the goal is reached, one step short is not', () => {
  const goals = [{ from: '2026-12-01', steps: 5000 }];
  assert.equal(reached(dayAt(today, 5000), goals), true);
  assert.equal(reached(dayAt(today, 4999.9), goals), false);
  assert.equal(reached(dayAt(today, 30000), goals), true);
  assert.equal(reached(dayAt(today, 0), goals), false);
});

test('a day before the first goal, or with nothing to see, is neither reached nor missed', () => {
  const goals = [{ from: '2026-12-01', steps: 5000 }];
  assert.equal(reached(dayAt('2026-11-29', 9000), goals), null);
  assert.equal(reached(dayAt(today, null), goals), null);
  assert.equal(reached(dayAt(today, 9000), []), null);
});

test('at the start the proposal is offered on any day, once there is a typical day', () => {
  assert.equal(shouldPropose({ days: steady(4000), today, goals: [] }), true);
  assert.equal(shouldPropose({ days: steady(4000, today, 6), today, goals: [] }), false);
  assert.equal(shouldPropose({ days: [], today: monday, goals: [] }), false);
});

test('later a new proposal comes only on a Monday, when it is a step away from the goal, up or down', () => {
  const goals = [{ from: '2026-11-01', steps: 4500 }];
  const asked = { goals, lastAsked: null };
  assert.equal(shouldPropose({ ...asked, days: steady(6000, monday), today: monday }), true);
  assert.equal(shouldPropose({ ...asked, days: steady(6000, today), today }), false);
  assert.equal(shouldPropose({ ...asked, days: steady(2000, monday), today: monday }), true);
  assert.equal(shouldPropose({ ...asked, days: steady(4000, monday), today: monday }), false); // 4 500 again
});

test('the step is 250 below 5 000, also when the proposal is 5 000 and the goal 4 750', () => {
  assert.equal(proposeGoal(4400), 5000);
  assert.equal(shouldPropose({ days: steady(4400, monday), today: monday, goals: [{ from: '2026-11-01', steps: 4750 }] }), true);
  assert.equal(shouldPropose({ days: steady(7400, monday), today: monday, goals: [{ from: '2026-11-01', steps: 8050 }] }), false);
});

test('nobody is asked twice about the same walking', () => {
  const goals = [{ from: '2026-11-01', steps: 9000 }]; // written by oneself, far from what is walked
  const lastAsked = '2026-12-14';
  const same = steady(3000, monday, 40);
  assert.equal(shouldPropose({ days: same, today: monday, goals, lastAsked }), false);
  assert.equal(shouldPropose({ days: same, today: monday, goals: [], lastAsked }), false); // declined at the start
  assert.equal(shouldPropose({ days: same, today: monday, goals, lastAsked: monday }), false);
  const more = [...walk('2026-11-11', Array(12).fill(3000)), ...walk('2026-11-23', Array(28).fill(6000))];
  assert.equal(shouldPropose({ days: more, today: monday, goals, lastAsked: '2026-11-23' }), true);
});

test('a last question older than the days that are read does not stop the next one', () => {
  assert.equal(shouldPropose({ days: steady(6000, monday), today: monday, goals: [{ from: '2026-01-01', steps: 4000 }], lastAsked: '2026-03-02' }), true);
});

test('a goal of one’s own is kept between 500 and 40 000 in steps of 50', () => {
  const table = [[0, 500], [-20, 500], [499, 500], [524, 500], [525, 550], [6240, 6250], [39999, 40000], [99999, 40000], [Infinity, 40000], [NaN, 500]];
  for (const [written, kept] of table) assert.equal(cleanGoal(written), kept, `${written}`);
});

test('ten years of history take less than 20 ms', () => {
  assert.ok(quickest(() => shouldPropose({ days: tenYears, today: monday, goals: [{ from: '2017-01-01', steps: 3000 }], lastAsked: '2026-12-14' })) < 20);
});
