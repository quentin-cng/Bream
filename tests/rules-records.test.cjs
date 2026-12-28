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

const { recordsOf } = require('../src/rules/records.ts');

const today = '2026-12-26'; // a Saturday
const goals = [{ from: '2026-11-01', steps: 5000 }];

test('the records are the best day, week, month and week of goal days since the record begins', () => {
  const days = [
    ...walk('2026-11-02', [9000, 9000, 9000, 9000, 9000, 9000, 9000]), // 63 000, seven goal days
    ...walk('2026-12-07', [30000, 30000, 30000, null, 0, 100, 100]), // 90 200, three goal days
  ];
  const records = recordsOf({ days, today, goals });
  assert.equal(records.first, '2026-11-02');
  assert.deepEqual(records.day, { day: '2026-12-07', steps: 30000 });
  assert.deepEqual(records.week, { from: '2026-12-07', steps: 90200 });
  assert.equal(records.month, null); // seven and five whole days with steps
  assert.deepEqual(records.goalDays, { from: '2026-11-02', count: 7 });
  assert.equal(records.steps, 153200);
});

test('today counts for the day, the week and the total, not for the average of the month', () => {
  const records = recordsOf({ days: [...walk('2026-11-30', [6000]), ...walk('2026-12-25', [4000, 20000])], today, goals });
  assert.deepEqual(records.day, { day: today, steps: 20000 });
  assert.deepEqual(records.week, { from: '2026-12-21', steps: 24000 });
  assert.equal(records.steps, 30000);
});

test('a month is a best one from its fourteenth whole day with steps, by the average of those days', () => {
  const plain = walk('2026-11-01', Array(30).fill(5000));
  const monthOf = (...december) => recordsOf({ days: [...plain, ...walk('2026-12-01', december)], today, goals }).month;
  assert.deepEqual(monthOf(...Array(13).fill(9000)), { from: '2026-11-01', average: 5000 });
  assert.deepEqual(monthOf(...Array(13).fill(9000), 0, null), { from: '2026-11-01', average: 5000 }); // days without steps are no fourteenth
  assert.deepEqual(monthOf(...Array(13).fill(9000), 0, null, 2000), { from: '2026-12-01', average: 8500 });
  assert.deepEqual(monthOf(...Array(12).fill(null), ...Array(13).fill(9000), 40000), { from: '2026-11-01', average: 5000 }); // the last is today
});

test('the metres are all that Health has, and unknown where it has none', () => {
  const days = [dayAt('2026-12-23', 100, 1200.5), dayAt('2026-12-24', 100, null), dayAt(today, 100, 800.7)];
  assert.equal(recordsOf({ days, today, goals }).metres, 2001);
  assert.equal(recordsOf({ days: walk(today, [100]), today, goals }).metres, null);
});

test('without data there are no records', () => {
  const nothing = { first: null, day: null, week: null, month: null, goalDays: null, steps: null, metres: null };
  assert.deepEqual(recordsOf({ days: [], today, goals }), nothing);
  assert.deepEqual(recordsOf({ days: walk('2026-12-24', [null, null, null]), today, goals }), nothing);
});

test('a first day without steps yet gives no record', () => {
  const records = recordsOf({ days: walk(today, [0]), today, goals });
  assert.deepEqual(records, { first: null, day: null, week: null, month: null, goalDays: null, steps: 0, metres: null });
});

test('without a goal there are no goal days, and the other records stand', () => {
  const records = recordsOf({ days: walk('2026-12-24', [3000, 4000, 5000]), today, goals: [] });
  assert.equal(records.goalDays, null);
  assert.equal(records.steps, 12000);
  assert.equal(records.first, '2026-12-24');
});

test('the week over the new year is one week, and 29 February one day like any other', () => {
  const records = recordsOf({ days: walk('2027-12-27', [1000, 1000, 1000, 1000, 1000, 1000, 1000]), today: '2028-03-01', goals });
  assert.deepEqual(records.week, { from: '2027-12-27', steps: 7000 });
  assert.deepEqual(recordsOf({ days: walk('2028-02-29', [12000]), today: '2028-03-01', goals }).day, { day: '2028-02-29', steps: 12000 });
});

test('ten years of history take less than 20 ms', () => {
  assert.ok(quickest(() => recordsOf({ days: tenYears, today, goals: [{ from: '2016-12-27', steps: 5000 }] })) < 20);
});

const { longestSeries, longestWalk } = require('../src/rules/records.ts');
const { streakOf } = require('../src/rules/streak.ts');

test('the longest series lets each week have its rest days and ends at one more', () => {
  const since = [{ from: '2026-11-02', steps: 5000 }];
  // Monday 2 November on: four with, two without, one with; then three without in one week; then two with.
  const days = walk('2026-11-02', [6000, 6000, 6000, 6000, 0, 0, 6000, 0, 0, 0, 6000, 6000, 0, 0]);
  assert.deepEqual(longestSeries({ days, today: '2026-11-15', goals: since, rest: 2 }), { count: 5, from: '2026-11-02', to: '2026-11-08' });
  assert.deepEqual(longestSeries({ days, today: '2026-11-15', goals: since, rest: 0 }), { count: 4, from: '2026-11-02', to: '2026-11-05' });
  assert.equal(longestSeries({ days, today: '2026-11-15', goals: [], rest: 2 }), null);
  assert.equal(longestSeries({ days: walk('2026-11-02', [100]), today: '2026-11-02', goals: since, rest: 2 }), null);
});

test('the longest series is the longest that the series has ever said', () => {
  let state = 7;
  const chance = () => (state = (state * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 40; round += 1) {
    const days = walk('2026-09-07', Array.from({ length: 90 }, () => (chance() < 0.35 + (round % 5) * 0.14 ? 6000 : 100)));
    const since = [{ from: '2026-09-09', steps: 5000 }];
    const rest = round % 4;
    const end = days.at(-1).date;
    let most = 0;
    for (const { date } of days) most = Math.max(most, streakOf({ today: date, days: days.filter((day) => day.date <= date), goals: since, rest }));
    assert.equal(longestSeries({ days, today: end, goals: since, rest })?.count ?? 0, most, `round ${round}`);
  }
});

test('the longest walk is the one that went farthest', () => {
  const walks = [{ id: 'a', metres: 900, seconds: 2000 }, { id: 'b', metres: 2400, seconds: 100 }, { id: 'c', metres: 2400, seconds: 900 }];
  assert.equal(longestWalk(walks).id, 'c');
  assert.equal(longestWalk([]), null);
});

test('six years of history take less than 20 ms for the series', () => {
  const since = [{ from: '2020-12-27', steps: 5000 }];
  assert.ok(quickest(() => longestSeries({ days: tenYears.slice(-2190), today, goals: since, rest: 2 })) < 20);
});
