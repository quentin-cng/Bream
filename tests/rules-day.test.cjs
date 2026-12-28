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

const { dayOf, midnight, addDays, daysFrom, daysBetween, weekdayOf, mondayOf, firstOfMonth, addMonths, lastOfMonth } = require('../src/rules/day.ts');

const hoursOf = (day) => (midnight(addDays(day, 1)) - midnight(day)) / 3600000;

test('a moment belongs to the day the phone shows, from its first minute to its last', () => {
  assert.equal(dayOf(new Date(2026, 11, 26, 0, 0)), '2026-12-26');
  assert.equal(dayOf(new Date(2026, 11, 26, 23, 59, 59, 999)), '2026-12-26');
  assert.equal(dayOf(new Date(2026, 0, 1)), '2026-01-01');
});

test('midnight is the beginning of the day in local time', () => {
  const at = midnight('2026-12-26');
  assert.deepEqual([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()], [2026, 11, 26, 0, 0]);
  assert.equal(dayOf(at), '2026-12-26');
});

test('the day of 23 hours in March is one day', () => {
  assert.equal(hoursOf('2026-03-29'), 23);
  assert.equal(addDays('2026-03-28', 1), '2026-03-29');
  assert.equal(addDays('2026-03-29', 1), '2026-03-30');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(dayOf(new Date(2026, 2, 29, 23, 30)), '2026-03-29');
  assert.deepEqual(daysFrom('2026-03-28', '2026-03-30'), ['2026-03-28', '2026-03-29', '2026-03-30']);
});

test('the day of 25 hours in October is one day', () => {
  assert.equal(hoursOf('2026-10-25'), 25);
  assert.equal(addDays('2026-10-24', 1), '2026-10-25');
  assert.equal(addDays('2026-10-25', 1), '2026-10-26');
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(dayOf(new Date(2026, 9, 25, 23, 30)), '2026-10-25');
});

test('a day whose midnight the clock skips is still itself', () => {
  process.env.TZ = 'America/Santiago';
  try {
    assert.equal(midnight('2026-09-06').getHours(), 1);
    assert.equal(dayOf(midnight('2026-09-06')), '2026-09-06');
    assert.equal(addDays('2026-09-05', 1), '2026-09-06');
  } finally {
    process.env.TZ = 'Europe/Paris';
  }
});

test('days go over months, years and 29 February by the calendar', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(daysBetween('2028-01-01', '2029-01-01'), 366);
  assert.equal(daysBetween('2026-12-26', '2026-12-20'), -6);
  assert.equal(daysFrom('2028-01-01', '2028-12-31').length, 366);
  assert.deepEqual(daysFrom('2026-12-26', '2026-12-26'), ['2026-12-26']);
  assert.deepEqual(daysFrom('2026-12-26', '2026-12-25'), []);
});

test('a week begins on Monday', () => {
  assert.equal(weekdayOf('2026-12-21'), 0);
  assert.equal(weekdayOf('2026-12-26'), 5);
  assert.equal(weekdayOf('2026-12-27'), 6);
  assert.equal(weekdayOf('1969-12-29'), 0);
  assert.equal(mondayOf('2026-12-27'), '2026-12-21');
  assert.equal(mondayOf('2026-12-21'), '2026-12-21');
  assert.equal(mondayOf('2027-01-02'), '2026-12-28');
});

test('a month has its first and last day, February by the year', () => {
  assert.equal(firstOfMonth('2026-12-26'), '2026-12-01');
  assert.equal(lastOfMonth('2026-12-01'), '2026-12-31');
  assert.equal(lastOfMonth('2028-02-10'), '2028-02-29');
  assert.equal(lastOfMonth('2026-02-10'), '2026-02-28');
  assert.equal(lastOfMonth('2100-02-10'), '2100-02-28');
});

test('months are added by the calendar, and a short month gives its last day', () => {
  assert.equal(addMonths('2026-12-26', 1), '2027-01-26');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(addMonths('2026-01-15', -13), '2024-12-15');
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
});
