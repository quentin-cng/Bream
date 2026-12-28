// The weight: the trend and its gaps, the aim and the limit it keeps, when a forecast is said, and the energy of the month's walking.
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

const { trendOf, changeSince, moves, farFromTrend, adult, leastAim, aimsUnder, reached, share, wayTo, fiveFits, weeksTo, monthEnergy } = require('../src/rules/weight.ts');
const { addDays } = require('../src/rules/day.ts');

const TODAY = '2026-12-26';
const at = (day, hour = 8) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();
const weighing = (day, kg, hour) => ({ at: at(day, hour), kg });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
/** A trend that falls by `pace` kilos a week, a point every `every` days up to today. */
const falling = (pace, count, every = 4, last = 80) => Array.from({ length: count }, (_, i) => {
  const ago = (count - 1 - i) * every;
  return { day: addDays(TODAY, -ago), kg: last + (pace * ago) / 7 };
});

test('the trend begins at the first weighing and takes a tenth of what differs, each day', () => {
  const points = trendOf([weighing('2026-12-01', 80), weighing('2026-12-02', 81), weighing('2026-12-03', 79)]);
  assert.deepEqual(points.map(({ day }) => day), ['2026-12-01', '2026-12-02', '2026-12-03']);
  near(points[0].kg, 80);
  near(points[1].kg, 80.1);
  near(points[2].kg, 80.1 + 0.1 * (79 - 80.1));
  assert.deepEqual(trendOf([]), []);
});

test('a gap between weighings counts every day of it, also over a change of the clocks', () => {
  near(trendOf([weighing('2026-12-01', 80), weighing('2026-12-11', 70)])[1].kg, 80 + (1 - 0.9 ** 10) * -10);
  near(trendOf([weighing('2026-10-24', 80), weighing('2026-10-26', 70)])[1].kg, 80 + (1 - 0.9 ** 2) * -10); // 49 hours
  // After a year without one the trend is all but the new weighing.
  near(Math.round(trendOf([weighing('2025-12-01', 90), weighing('2026-12-01', 70)])[1].kg * 100) / 100, 70);
});

test('of several weighings on one day the last counts, so that a correction replaces', () => {
  const points = trendOf([weighing('2026-12-01', 80), weighing('2026-12-02', 87, 7), weighing('2026-12-02', 79, 21)]);
  assert.equal(points.length, 2);
  near(points[1].kg, 79.9);
});

test('the change over a stretch is that of the trend, which began long before it', () => {
  const points = [{ day: '2026-06-01', kg: 90 }, { day: '2026-09-20', kg: 84 }, { day: '2026-11-01', kg: 83 }, { day: '2026-12-20', kg: 82.5 }];
  near(changeSince(points, '2026-09-26'), -1.5);
  near(changeSince(points, '2025-01-01'), -7.5); // the stretch is longer than the trend
  assert.equal(changeSince(points, '2026-12-21'), null); // no weighing since
  assert.equal(changeSince(points.slice(0, 1), '2026-01-01'), null);
  assert.equal(changeSince([], '2026-01-01'), null);
  assert.deepEqual([moves(-0.6), moves(-0.4), moves(0), moves(0.49), moves(0.5)], ['down', 'flat', 'flat', 'flat', 'up']);
});

test('far from the trend is more than 5 kg within a week of it', () => {
  const points = [{ day: '2026-12-19', kg: 80 }];
  assert.equal(farFromTrend(points, 85.1, TODAY), true);
  assert.equal(farFromTrend(points, 74.9, TODAY), true);
  assert.equal(farFromTrend(points, 85, TODAY), false);
  assert.equal(farFromTrend(points, 100, '2026-12-27'), false, 'the trend is older than a week');
  assert.equal(farFromTrend([], 100, TODAY), false);
});

test('18 and over, for certain: a year of birth alone says it only the year after', () => {
  assert.equal(adult(2007, TODAY), true);
  assert.equal(adult(2008, TODAY), null); // 18 in this very year: to be asked
  assert.equal(adult(2009, TODAY), false);
  assert.equal(adult(2008, '2027-01-01'), true);
  assert.equal(adult(2012, TODAY), false);
});

test('the aim: 5 % under the trend on a half kilo, never under a BMI of 18,5, none near it', () => {
  assert.equal(leastAim(170), 53.5); // 18.5 x 1.7 x 1.7 = 53.47
  assert.deepEqual(aimsUnder(78.6, 170), { least: 53.5, most: 78, proposed: 74.5 });
  assert.deepEqual(aimsUnder(55, 170), { least: 53.5, most: 54.5, proposed: 53.5 }); // 5 % would be 52.25
  assert.equal(aimsUnder(54.4, 170), null); // less than a kilo of room
  assert.equal(aimsUnder(50, 170), null);
  for (let cm = 140; cm <= 210; cm += 1) {
    for (let trend = 40; trend <= 130; trend += 0.7) {
      const range = aimsUnder(trend, cm);
      if (!range) continue;
      for (const aim of [range.least, range.proposed, range.most]) {
        assert.ok(aim / (cm / 100) ** 2 >= 18.5 && aim < trend && Number.isInteger(aim * 2), `${trend} kg, ${cm} cm: ${aim}`);
      }
      assert.ok(range.least <= range.proposed && range.proposed <= range.most);
    }
  }
});

test('an aim is reached as the trend is written, and the way to it is a share from 0 to 1', () => {
  assert.equal(reached(75.04, 75), true);
  assert.equal(reached(75.06, 75), false);
  near(share(80, 77.5, 75), 0.5);
  assert.equal(share(80, 81, 75), 0);
  assert.equal(share(80, 74, 75), 1);
  assert.equal(share(75, 75, 75), 0);
});

test('a forecast is a range of weeks, and only with 6 weighings over 14 days', () => {
  const points = falling(0.25, 8); // 28 days
  const [low, high] = weeksTo(points, 77, TODAY); // 3 kg at a quarter a week: 12 weeks
  assert.deepEqual([low, high], [9, 15]);
  assert.equal(weeksTo(points.slice(3), 77, TODAY), null, 'five weighings');
  assert.equal(weeksTo(falling(0.25, 7, 2), 77, TODAY), null, '12 days');
  assert.ok(weeksTo(falling(0.25, 8, 2), 77, TODAY), '14 days');
  assert.equal(weeksTo(points, 77, addDays(TODAY, 20)), null, 'nothing recent');
});

test('no forecast when the trend is flat, rises, falls faster than half a kilo a week, or the aim is over a year away', () => {
  assert.equal(weeksTo(falling(0, 8), 77, TODAY), null);
  assert.equal(weeksTo(falling(0.05, 8), 77, TODAY), null);
  assert.equal(weeksTo(falling(-0.3, 8), 77, TODAY), null);
  assert.equal(weeksTo(falling(0.6, 8), 70, TODAY), null);
  assert.equal(weeksTo(falling(0.12, 8), 70, TODAY), null);
  assert.equal(weeksTo(falling(0.25, 8), 80, TODAY), null, 'already there');
  // Never a promise faster than half a kilo a week.
  const [low] = weeksTo(falling(0.49, 8), 70, TODAY);
  assert.ok(10 / low <= 0.5);
});

test('the energy of this month: as Health counted it, so that it is the number of Progrès', () => {
  const day = (date, kcal) => ({ date, steps: null, metres: 9000, floors: null, minutes: null, kcal });
  const days = [day('2026-11-30', 5000), day('2026-12-01', 2001.5), day('2026-12-02', null), day(TODAY, 1862)];
  assert.deepEqual(monthEnergy(days, TODAY, 80), { kcal: 3860, counted: true });
  assert.deepEqual(monthEnergy(days, TODAY, null), { kcal: 3860, counted: true }, 'no weight is needed for that');
});

test('where Health counts none, the energy of this month’s distance, at one’s own weight, to the nearest ten', () => {
  const day = (date, metres) => ({ date, steps: null, metres, floors: null, minutes: null, kcal: null });
  const days = [day('2026-11-30', 50000), day('2026-12-01', 30000), day('2026-12-02', null), day(TODAY, 20000)];
  // 50 km at 1,3 m/s: (1.94 x 1.3^0.43 + 0.24 x 1.3^4) W/kg x 80 kg x 38 462 s / 4184 = 2 101 kcal
  assert.deepEqual(monthEnergy(days, TODAY, 80), { kcal: 2100, counted: false });
  assert.ok(monthEnergy(days, TODAY, 100).kcal > 2100);
  assert.equal(monthEnergy(days, TODAY, null), null, 'nobody knows for whom');
  assert.equal(monthEnergy([day('2026-11-30', 50000)], TODAY, 80), null);
  assert.equal(monthEnergy([day(TODAY, null)], TODAY, 80), null);
});

test('the way to an aim: at the start, since then and still to go add up as they are written', () => {
  const points = [{ day: '2026-09-01', kg: 85 }, { day: '2026-10-01', kg: 84.04 }, { day: '2026-12-20', kg: 80.76 }];
  // Chosen on a day without a weighing: the trend of the one before. 84,0 − 3,2 = 80,8, and 5,8 more make 75.
  assert.deepEqual(wayTo(points, 75, '2026-10-05'), { start: 84, day: '2026-10-01', since: -3.2, left: 5.8 });
  assert.deepEqual(wayTo(points, 75, '2026-08-01'), { start: 85, day: '2026-09-01', since: -4.2, left: 5.8 }, 'chosen before the first weighing');
  assert.deepEqual(wayTo(points, 75), { start: 85, day: '2026-09-01', since: -4.2, left: 5.8 });
  assert.deepEqual(wayTo(points, 75, '2026-12-26'), { start: 80.8, day: '2026-12-20', since: null, left: 5.8 }, 'nothing weighed since');
  assert.deepEqual(wayTo(points.slice(0, 1), 80, '2026-09-01'), { start: 85, day: '2026-09-01', since: null, left: 5 }, 'one weighing');
});

test('« 5 % de moins » is not said where 5 % under is under what the height allows', () => {
  // 170 cm: nothing under 53,5 kg. 5 % under 56,4 is 53,58, under 56,3 it is 53,49.
  assert.equal(fiveFits(56.4, 170), true);
  assert.equal(fiveFits(56.3, 170), false);
});
