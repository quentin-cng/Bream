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

const { rangeOf, barsOf } = require('../src/rules/range.ts');

const today = '2026-12-26'; // a Saturday
const values = (result) => result.bars.map((bar) => bar.value);

test('a stretch is the calendar day, week, month or year, this one or one before', () => {
  assert.deepEqual(rangeOf('day', today, 0), { from: today, to: today });
  assert.deepEqual(rangeOf('day', today, 26), { from: '2026-11-30', to: '2026-11-30' });
  assert.deepEqual(rangeOf('week', today, 0), { from: '2026-12-21', to: '2026-12-27' });
  assert.deepEqual(rangeOf('week', '2027-01-01', 0), { from: '2026-12-28', to: '2027-01-03' });
  assert.deepEqual(rangeOf('week', today, 1), { from: '2026-12-14', to: '2026-12-20' });
  assert.deepEqual(rangeOf('month', today, 0), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(rangeOf('month', '2028-03-31', 1), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(rangeOf('month', today, 12), { from: '2025-12-01', to: '2025-12-31' });
  assert.deepEqual(rangeOf('year', today, 1), { from: '2025-01-01', to: '2025-12-31' });
});

test('a week has seven bars, one a day, and the days to come are empty', () => {
  const week = barsOf('week', 0, today, walk('2026-12-21', [4000, null, 6000, 0, 8000, 2000]));
  assert.deepEqual(values(week), [4000, null, 6000, 0, 8000, 2000, null]);
  assert.deepEqual(week.bars.map((bar) => bar.now), [false, false, false, false, false, true, false]);
  assert.deepEqual(week.bars.map((bar) => bar.future), [false, false, false, false, false, false, true]);
  assert.deepEqual(week.bars[0], { key: '2026-12-21', from: '2026-12-21', to: '2026-12-21', value: 4000, now: false, future: false });
});

test('the average is of the whole days with steps, today left out, while total and best day count today', () => {
  const week = barsOf('week', 0, today, walk('2026-12-21', [4000, null, 6000, 0, 8001, 30000]));
  assert.equal(week.average, 6000); // (4000 + 6000 + 8001) / 3, rounded down
  assert.equal(week.total, 48001);
  assert.deepEqual(week.best, { day: today, steps: 30000 });
});

test('of two equal days the first is the best', () => {
  assert.deepEqual(barsOf('week', 0, today, walk('2026-12-21', [5000, 9000, 9000])).best, { day: '2026-12-22', steps: 9000 });
});

test('without any data there is no number at all, not a zero', () => {
  for (const kind of ['day', 'week', 'month', 'year']) {
    for (const days of [[], walk('2026-12-20', [null, null, null, null, null, null, null])]) {
      const result = barsOf(kind, 0, today, days);
      assert.ok(result.bars.every((bar) => bar.value === null), kind);
      assert.deepEqual([result.total, result.average, result.best], [null, null, null], kind);
    }
  }
});

test('once any day has steps, a today without steps shows 0', () => {
  const week = barsOf('week', 0, today, walk('2026-12-01', [5000]));
  assert.equal(week.bars[5].value, 0);
  assert.equal(week.total, 0);
  assert.equal(week.average, null);
  assert.equal(week.best, null);
  assert.equal(barsOf('day', 0, today, walk('2026-12-01', [5000])).total, 0);
});

test('a new walker with three days has bars from the first of them on and nothing before', () => {
  const month = barsOf('month', 0, today, walk('2026-12-24', [3000, 5000, 100]));
  assert.equal(month.bars.length, 31);
  assert.ok(month.bars.slice(0, 23).every((bar) => bar.value === null && !bar.future));
  assert.deepEqual(values(month).slice(23, 26), [3000, 5000, 100]);
  assert.equal(month.average, 4000);
  assert.equal(month.total, 8100);
  assert.equal(barsOf('month', 1, today, walk('2026-12-24', [3000])).total, null);
});

test('a month has as many bars as days', () => {
  assert.equal(barsOf('month', 0, '2028-02-29', []).bars.length, 29);
  assert.equal(barsOf('month', 0, '2026-02-28', []).bars.length, 28);
  assert.equal(barsOf('month', 1, today, []).bars.length, 30);
});

test('a month in the year is as high as the average of its whole days, and the best day of the year keeps its date', () => {
  const days = [
    ...walk('2026-10-01', [2000, null, 4000, 0, 30000]),
    ...walk('2026-11-01', [null, null]),
    ...walk('2026-12-24', [6000, 7000, 90]),
  ];
  const year = barsOf('year', 0, today, days);
  assert.equal(year.bars.length, 12);
  assert.deepEqual(values(year), [null, null, null, null, null, null, null, null, null, 12000, null, 6500]);
  assert.deepEqual(year.bars[11], { key: '2026-12', from: '2026-12-01', to: '2026-12-31', value: 6500, now: true, future: false });
  assert.deepEqual(year.best, { day: '2026-10-05', steps: 30000 });
  assert.equal(year.total, 49090);
  assert.equal(year.average, 9800); // of the days, not of the months
});

test('the months to come are marked and empty', () => {
  const year = barsOf('year', 0, '2027-01-01', walk('2026-12-30', [5000, 6000, 700]));
  assert.equal(year.bars[0].now, true);
  assert.equal(year.bars[0].value, null); // only today so far
  assert.equal(year.total, 700);
  assert.ok(year.bars.slice(1).every((bar) => bar.future && bar.value === null));
  assert.equal(barsOf('year', 1, '2027-01-01', walk('2026-12-30', [5000, 6000, 700])).total, 11000);
});

test('a week across the new year counts the days of both years', () => {
  const week = barsOf('week', 0, '2027-01-01', walk('2026-12-28', [1000, 2000, 3000, 4000, 5000]));
  assert.equal(week.total, 15000);
  assert.equal(week.average, 2500);
});

test('the weeks of both clock changes have seven days, each once', () => {
  for (const [day, from] of [['2026-03-29', '2026-03-23'], ['2026-10-25', '2026-10-19']]) {
    const week = barsOf('week', 0, day, walk(from, [1, 2, 3, 4, 5, 6, 7]));
    assert.deepEqual(values(week), [1, 2, 3, 4, 5, 6, 7]);
    assert.equal(week.total, 28);
  }
});

test('a day has 24 bars of hours, and its total is the sum Health gives for the day', () => {
  const hours = Array.from({ length: 24 }, (_, i) => (i === 8 ? 1200.7 : i === 9 ? 0 : null));
  const day = barsOf('day', 0, today, walk(today, [1201]), hours, 14);
  assert.equal(day.bars.length, 24);
  assert.equal(day.bars[8].value, 1200);
  assert.equal(day.bars[9].value, 0);
  assert.equal(day.bars[10].value, null);
  assert.deepEqual(day.bars.map((bar) => bar.key).slice(7, 9), ['07', '08']);
  assert.deepEqual(day.bars.filter((bar) => bar.now).map((bar) => bar.key), ['14']);
  assert.deepEqual(day.bars.filter((bar) => bar.future).map((bar) => bar.key), ['15', '16', '17', '18', '19', '20', '21', '22', '23']);
  assert.equal(day.total, 1201);
});

test('a past day has no present hour and nothing to come', () => {
  const day = barsOf('day', 1, today, walk('2026-12-25', [5000]), Array(24).fill(10), 14);
  assert.ok(day.bars.every((bar) => !bar.now && !bar.future && bar.value === 10));
  assert.equal(day.total, 5000);
  assert.equal(day.average, 5000);
  assert.ok(barsOf('day', 0, today, [], undefined).bars.every((bar) => !bar.now && !bar.future && bar.value === null));
});

test('ten years of history take less than 20 ms', () => {
  for (const kind of ['day', 'week', 'month', 'year']) {
    assert.ok(quickest(() => barsOf(kind, 0, today, tenYears, Array(24).fill(1), 12)) < 20, kind);
  }
});

const { byDay, firstOf } = require('../src/rules/count.ts');
const { compare, goalDaysOf } = require('../src/rules/range.ts');

const whole = (date, steps, metres, kcal, minutes) => ({ date, steps, metres, floors: null, minutes, kcal });

test('the bars of distance, energy and time are counted as those of steps are', () => {
  const days = [whole('2026-12-24', 3000, 2000.5, 100.5, null), whole('2026-12-25', 5000, 4000, null, 30), whole(today, 900, 700, 40, null)];
  const far = barsOf('week', 0, today, days, undefined, undefined, 'metres');
  assert.deepEqual(values(far), [null, null, null, 2000.5, 4000, 700, null]);
  assert.equal(far.average, 3000); // whole days only, today left out
  assert.equal(far.total, 6700.5);
  assert.deepEqual(far.best, { day: '2026-12-25', steps: 4000 });
  assert.deepEqual(values(barsOf('week', 0, today, days, undefined, undefined, 'kcal')), [null, null, null, 100.5, null, 40, null]);
  // Minutes were seen on one day, not on today yet: reading works, so today has 0.
  assert.deepEqual(values(barsOf('week', 0, today, days, undefined, undefined, 'minutes')), [null, null, null, null, 30, 0, null]);
  assert.equal(byDay([whole(today, 100, null, null, null)], today, 'metres').size, 0, 'what was never seen is not 0');
});

test('a record begins on the first day that has some of it', () => {
  const days = [whole('2026-12-23', null, null, null, null), whole('2026-12-24', 0, 5, null, null), whole('2026-12-25', 10, 8, null, null)];
  assert.equal(firstOf(days, today, 'steps'), '2026-12-25');
  assert.equal(firstOf(days, today, 'metres'), '2026-12-24');
  assert.equal(firstOf(days, today, 'kcal'), null);
});

test('the goal days of a stretch are those so far that had a goal, each by its own', () => {
  const goals = [{ from: '2026-12-09', steps: 5000 }, { from: '2026-12-23', steps: 8000 }];
  const days = walk('2026-12-07', [6000, 4000, 6000, null, 5000, 0, 9000, 0, 0, 0, 0, 0, 0, 0, 6000, 6000, 8000, 7999, 6000, 100]);
  // The first goal holds from the Monday of its week.
  assert.deepEqual(goalDaysOf('2026-12-07', '2026-12-13', days, goals, today), { reached: 4, had: 7 });
  // 6000 counted while the goal was 5000, not once it is 8000; today without it is one of the days, those to come are not.
  assert.deepEqual(goalDaysOf('2026-12-21', '2026-12-27', days, goals, today), { reached: 3, had: 6 });
  assert.equal(goalDaysOf('2026-11-01', '2026-11-30', days, goals, today), null);
  assert.equal(goalDaysOf('2026-12-21', '2026-12-27', days, [], today), null);
});

test('one amount against another, in five steps', () => {
  assert.deepEqual([1300, 1100, 1050, 1000, 950, 900, 700].map((now) => compare(now, 1000)), [2, 1, 0, 0, 0, -1, -2]);
  assert.deepEqual([compare(null, 5), compare(5, null), compare(5, 0), compare(0, 5)], [null, null, null, -2]);
});

test('the line of the goal is as high as it was on each day, and only over the days that had one', () => {
  const { linesOf } = require('../src/rules/range.ts');
  assert.deepEqual(linesOf([null, null, 6000, 6000, 6000]), [{ from: 2, to: 4, steps: 6000 }]);
  assert.deepEqual(linesOf([6000, 6000, 7000, 6000]), [{ from: 0, to: 1, steps: 6000 }, { from: 2, to: 2, steps: 7000 }, { from: 3, to: 3, steps: 6000 }]);
  assert.deepEqual(linesOf([null, null]), []);
  assert.deepEqual(linesOf([]), []);
});
