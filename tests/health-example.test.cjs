// The made-up walker of the browser. The clock is the tests', the storage a false one.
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

const { addDays, dayOf, daysFrom, midnight, weekdayOf } = require('../src/rules/day.ts');

const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) },
});
// The page loaded anew.
const load = () => {
  const path = require.resolve('../src/health/here.web.ts');
  delete require.cache[path];
  return require(path);
};
const at = (t, ...when) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: new Date(...when) });
  t.after(() => storage.clear());
};

const sum = (values) => values.reduce((all, value) => all + (value ?? 0), 0);
const mean = (values) => sum(values) / values.length;
const YEAR = ['2025-08-19', '2026-09-22'];

test('the walker is the same on every run, at every hour and on every machine', async (t) => {
  at(t, 2026, 8, 22, 8, 0);
  const one = await load().source.days(YEAR[0], '2026-09-21');
  const hours = await load().source.hours('2026-09-12');
  t.mock.timers.setTime(new Date(2026, 8, 22, 21, 47).getTime());
  assert.deepEqual(await load().source.days(YEAR[0], '2026-09-21'), one);
  for (const zone of ['Pacific/Auckland', 'America/Los_Angeles']) {
    process.env.TZ = zone;
    t.mock.timers.setTime(new Date(2026, 8, 22, 12, 0).getTime());
    assert.deepEqual(await load().source.days(YEAR[0], '2026-09-21'), one, zone);
    assert.deepEqual(await load().source.hours('2026-09-12'), hours, zone);
  }
  process.env.TZ = 'Europe/Paris';
});

test('400 days of a usual walker: livelier on Saturday, quiet on Sunday, two lazy weeks', async (t) => {
  at(t, 2026, 8, 22, 23, 59);
  const { source } = load();
  assert.equal(source.example, true);
  assert.equal(await source.begins(), YEAR[0]);
  const all = await source.days(addDays(YEAR[0], -1), addDays(YEAR[1], 1));
  assert.equal(all[0].steps, null);
  assert.equal(all.at(-1).steps, null);
  const days = all.slice(1, -1);
  assert.equal(days.length, 400);
  const lazy = days.filter(({ date }) => /-02-(09|1[0-5])$|-08-1[0-6]$/.test(date));
  assert.ok(lazy.length >= 14);
  const usual = days.slice(0, -1).filter((day) => !lazy.includes(day));
  const of = (test) => mean(usual.filter(({ date }) => test(weekdayOf(date))).map((day) => day.steps));
  assert.ok(mean(days.map((day) => day.steps)) > 5400 && mean(days.map((day) => day.steps)) < 6600);
  assert.ok(of((weekday) => weekday === 5) > of((weekday) => weekday < 5) * 1.15);
  assert.ok(of((weekday) => weekday === 6) < of((weekday) => weekday < 5) * 0.85);
  assert.ok(mean(lazy.map((day) => day.steps)) < 2600);
  for (const day of days.slice(0, -1)) {
    assert.ok(Number.isSafeInteger(day.steps) && day.steps > 500, day.date);
    // A walker’s pace: 0,7 to 0,75 m a step, and a quarter to nearly half of the steps in minutes of 100 to 115.
    assert.ok(day.metres > day.steps * 0.7 - 1 && day.metres <= day.steps * 0.75, day.date);
    assert.ok(day.minutes * 100 <= day.steps * 0.45 && (day.minutes + 1) * 115 > day.steps * 0.25, day.date);
    assert.ok(day.kcal > day.steps * 0.03 && day.kcal < day.steps * 0.05, day.date);
    assert.ok(day.floors === null || (day.floors > 0 && day.floors < 30), day.date);
    const hours = await source.hours(day.date);
    assert.equal(sum(hours), day.steps, day.date);
    assert.ok(hours.slice(0, 7).every((steps) => steps === null) && hours[23] === null, `${day.date}: nothing at night`);
  }
});

test('today goes only up to this minute', async (t) => {
  at(t, 2026, 8, 22, 0, 30);
  const { source } = load();
  const steps = async () => (await source.days('2026-09-22', '2026-09-22'))[0].steps;
  assert.equal(await steps(), null);
  assert.equal(await source.since(midnight('2026-09-22').getTime()), null);
  let before = 0;
  for (const hour of [8, 12, 13, 19, 23]) {
    t.mock.timers.setTime(new Date(2026, 8, 22, hour, 30).getTime());
    const hours = await source.hours('2026-09-22');
    assert.ok(hours.slice(hour + 1).every((value) => value === null), `after ${hour}`);
    assert.equal(sum(hours), await steps());
    assert.ok(sum(hours) > before, `more at ${hour}`);
    before = sum(hours);
  }
});

test('the steps since a moment are those of the same days and hours, exactly', async (t) => {
  at(t, 2026, 8, 22, 18, 20);
  const { source } = load();
  const hoursSince = async (first) => {
    let all = 0;
    for (const date of daysFrom(first, '2026-09-22')) all += sum(await source.hours(date));
    return all;
  };
  for (const first of ['2026-09-22', '2026-09-21', '2026-08-01']) {
    assert.equal(await source.since(midnight(first).getTime()), await hoursSince(first), first);
  }
  assert.equal(await source.since(0), await hoursSince(YEAR[0]));
  // Half way through an hour, half of it is still to come.
  const noon = new Date(2026, 8, 21, 12, 0).getTime();
  const hour = (await source.hours('2026-09-21'))[12];
  assert.equal(await source.since(noon) - await source.since(noon + 1_800_000), Math.floor(hour / 2));
  assert.equal(await source.since(Date.now()), null);
  assert.equal(await source.since(Date.now() + 1000), null);
});

test('days of 23 and of 25 hours are whole days of the clock', async (t) => {
  at(t, 2026, 9, 27, 12, 0);
  const { source } = load();
  for (const [date, length] of [['2026-03-29', 23], ['2026-10-25', 25]]) {
    assert.equal((midnight(addDays(date, 1)) - midnight(date)) / 3_600_000, length);
    const [before, day, after] = [addDays(date, -1), date, addDays(date, 1)];
    assert.deepEqual((await source.days(before, after)).map((each) => each.date), [before, day, after]);
    const [{ steps }] = await source.days(date, date);
    const hours = await source.hours(date);
    assert.equal(hours.length, 24);
    assert.equal(sum(hours), steps);
    assert.equal(hours[2], null);
    assert.equal(await source.since(midnight(date).getTime()) - await source.since(midnight(after).getTime()), steps);
  }
});

test('the example is new until it is connected, and a reload remembers that', async (t) => {
  at(t, 2026, 8, 22, 12, 0);
  const { source } = load();
  assert.equal(await source.status(), 'new');
  assert.equal(await source.connect(), 'asked');
  assert.equal(await source.status(), 'asked');
  assert.equal(await load().source.status(), 'asked');
});

test('a walk comes in by small portions, calls those who watch, and a reload keeps it', async (t) => {
  at(t, 2026, 8, 22, 3, 0);
  const web = load();
  const before = (await web.source.days('2026-09-22', '2026-09-22'))[0].steps;
  assert.equal(before, null);
  const start = Date.now();
  const seen = [];
  const stop = web.source.watch(() => { seen.push(Date.now() - start); });
  web.walkExample(1000, 3000);
  const steps = async (source) => (await source.days(dayOf(new Date()), dayOf(new Date())))[0].steps;
  assert.equal(await steps(web.source), null);
  t.mock.timers.tick(1000);
  assert.equal(await steps(web.source), 333);
  t.mock.timers.tick(1000);
  t.mock.timers.tick(1000);
  assert.equal(await steps(web.source), 1000);
  assert.deepEqual(seen, [1000, 2000, 3000]);
  assert.equal(await web.source.since(start), 1000);
  assert.equal(await web.source.since(start + 1000), 667);
  assert.equal((await web.source.hours('2026-09-22'))[3], 1000);

  const again = load();
  assert.equal(await steps(again.source), 1000);
  stop();
  web.walkExample(10, 0);
  t.mock.timers.tick(1);
  assert.equal(seen.length, 3);
  // The next day it is still the walk of that day.
  t.mock.timers.setTime(new Date(2026, 8, 23, 3, 0).getTime());
  assert.equal((await load().source.days('2026-09-22', '2026-09-22'))[0].steps, (await load().source.hours('2026-09-22')).reduce((all, value) => all + (value ?? 0), 0));
  assert.equal(await load().source.since(start) >= 1010, true);
});
