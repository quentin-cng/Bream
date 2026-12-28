// Two programs for the same numbers: the app's rules, and tools/studio/expected/expected.mjs, which was written from the definitions alone.
// Made-up walkers go through both. Where they differ, one of them or the definition is wrong.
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

globalThis.window ??= globalThis; // pieces.js belongs to the island's page

const { addDays, midnight } = require('../src/rules/day.ts');
const { firstOf } = require('../src/rules/count.ts');
const { goalOn, proposeGoal, typicalDay } = require('../src/rules/goal.ts');
const { barsOf, goalDaysOf } = require('../src/rules/range.ts');
const { longestSeries, longestWalk, recordsOf } = require('../src/rules/records.ts');
const { stampsOf } = require('../src/rules/stamps.ts');
const { streakOf } = require('../src/rules/streak.ts');
const { weekOf } = require('../src/rules/week.ts');
const { trendOf } = require('../src/rules/weight.ts');

const OF = { steps: 'steps', distance: 'metres', kcal: 'kcal', minutes: 'minutes' };
const near = (a, b) => (a === null || b === null ? a === b : Math.abs(a - b) < 1e-6);

// The same walkers every time.
function dice(seed) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { chance: (p) => next() < p, from: (low, high) => low + Math.floor(next() * (high - low + 1)), real: (low, high) => low + next() * (high - low) };
}

function walker(seed) {
  const d = dice(seed);
  const today = addDays('2024-01-01', d.from(0, 1400));
  const length = d.chance(0.2) ? d.from(1, 20) : d.from(20, 900);
  const usual = d.from(800, 14000);
  const holes = d.chance(0.5) ? 0 : d.real(0, 0.4);
  const list = [];
  let away = 0;
  for (let i = length - 1; i >= 0; i--) {
    if (d.chance(0.01)) away = d.from(2, 9);
    const day = addDays(today, -i);
    if (away > 0 || d.chance(holes)) { away -= 1; if (d.chance(0.5)) continue; list.push({ day, steps: 0 }); continue; }
    const steps = usual * d.real(0.2, 1.8) + (d.chance(0.02) ? 20000 : 0);
    list.push({ day, steps, metres: d.chance(0.95) ? steps * d.real(0.6, 0.8) : null, kcal: d.chance(0.9) ? steps * 0.04 : null, minutes: d.chance(0.7) ? d.from(0, 120) : null, flights: d.chance(0.8) ? d.from(0, 20) : null });
  }
  const goals = [];
  if (d.chance(0.9)) for (let from = addDays(today, -d.from(0, Math.min(length + 10, 400))), n = d.from(1, 5); n > 0 && from <= today; n--, from = addDays(from, d.from(1, 90))) goals.push({ from, steps: d.from(4, 40) * 250 });
  const walks = Array.from({ length: d.from(0, 60) }, () => {
    const start = midnight(addDays(today, -d.from(0, 300))).getTime() + d.from(6 * 3600, 20 * 3600) * 1000;
    return { start, metres: d.chance(0.1) ? 0 : d.from(200, 13000), seconds: d.from(120, 9000), steps: 1000, brisk: null };
  }).sort((a, b) => a.start - b.start);
  const weighings = Array.from({ length: d.from(0, 40) }, () => ({ at: midnight(addDays(today, -d.from(0, 400))).getTime() + d.from(5 * 3600, 23 * 3600) * 1000, kg: Math.round(d.real(600, 950)) / 10 })).sort((a, b) => a.at - b.at);
  return { today, list, goals, rest: d.from(0, 5), walks, weighings };
}

// The days as the app has them from Health: every day from the first to today, what is not there as null.
function asTheAppHasThem(list, today) {
  const by = new Map(list.map((one) => [one.day, one]));
  const days = [];
  for (let date = list[0]?.day ?? today; date <= today; date = addDays(date, 1)) {
    const one = by.get(date);
    days.push({ date, steps: one?.steps ?? null, metres: one?.metres ?? null, floors: one?.flights ?? null, minutes: one?.minutes ?? null, kcal: one?.kcal ?? null });
  }
  return days;
}

const dayOfWalk = ({ start }) => { const d = new Date(start); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function compare(expected, { today, list, goals, rest, walks, weighings }, name) {
  const days = asTheAppHasThem(list, today);
  const kept = walks.map((walk) => ({ ...walk, day: dayOfWalk(walk) }));
  const want = expected({ days: list }, { today, goals, rest, walks: kept, weighings });
  const same = (got, wanted, what) => assert.deepEqual(got, wanted, `${name}: ${what}`);

  const typical = typicalDay(days, today);
  same(typical, want.typical.value, 'typical day');
  same(typical === null ? null : proposeGoal(typical), want.proposed.value, 'proposed goal');
  same(goalOn(today, goals), want.today.goal.value, 'goal today');
  const week = weekOf({ today, days, goals, rest });
  same([week.done, week.wanted, week.full], [want.week.done, want.week.wanted, want.week.full], 'week');
  same(streakOf({ today, days, goals, rest }), want.series.value, 'series');
  const longest = longestSeries({ days, today, goals, rest });
  same(longest ?? { count: 0, from: null, to: null }, { count: want.longestSeries.value, from: want.longestSeries.from, to: want.longestSeries.to }, 'longest series');

  for (const [metric, of] of Object.entries(OF)) {
    for (const kind of ['day', 'week', 'month', 'year']) {
      for (const back of [0, 1, 2, 3]) {
        const at = `${metric} ${kind} ${back}`;
        const got = barsOf(kind, back, today, days, undefined, undefined, of);
        const wanted = want.ranges[metric][kind][back];
        same([got.from, got.to], [wanted.from, wanted.to], `${at} stretch`);
        // The app rounds every average down; the difference is that of what is written.
        const average = wanted.average.value === null ? null : Math.floor(wanted.average.value);
        assert.ok(near(got.total ?? 0, wanted.total.value ?? 0), `${name}: ${at} total ${got.total} ${wanted.total.value}`);
        same(got.average, average, `${at} average`);
        same(got.best?.day ?? null, wanted.best.day, `${at} best day`);
        assert.ok(near(got.best?.steps ?? null, wanted.best.value), `${name}: ${at} best`);
        if (kind !== 'day') {
          const bars = got.bars.map(({ value }) => value || null);
          const wantedBars = wanted.bars.map(({ value }) => (value === null || !value ? null : kind === 'year' ? Math.floor(value) || null : value));
          assert.ok(bars.length === wantedBars.length && bars.every((value, i) => near(value, wantedBars[i])), `${name}: ${at} bars ${JSON.stringify(bars)} ${JSON.stringify(wantedBars)}`);
        }
        if (metric === 'steps') {
          const reached = goalDaysOf(got.from, got.to, days, goals, today);
          same([reached?.reached ?? 0, reached?.had ?? 0], [wanted.goalDays.done, wanted.goalDays.of], `${at} days with the goal`);
          const before = barsOf(kind, back + 1, today, days).average;
          same(got.average === null || before === null ? null : got.average - before, wanted.difference.value, `${at} compared`);
        }
      }
    }
  }

  const records = recordsOf({ days, today, goals });
  same(records.first, want.records.begins, 'record begins');
  same(firstOf(days, today, 'steps') === null, want.records.begins === null, 'first day');
  same([records.day?.day ?? null, records.day?.steps ?? null], [want.records.bestDay?.day ?? null, want.records.bestDay?.value ?? null], 'best day');
  same([records.week?.from ?? null, records.week?.steps ?? null], [want.records.bestWeek?.from ?? null, want.records.bestWeek?.value ?? null], 'best week');
  same([records.month?.from.slice(0, 7) ?? null, records.month?.average ?? null], [want.records.bestMonth?.month ?? null, want.records.bestMonth?.value ?? null], 'best month');
  same(longestWalk(kept)?.metres ?? null, want.records.longestWalk?.metres?.value ?? want.records.longestWalk?.value ?? (kept.length ? 0 : null), 'longest walk');

  for (const { id, day, have } of stampsOf({ days, today, goals, rest, island: null, walks: kept })) {
    const wanted = want.achievements[id];
    if (!wanted) continue; // of the island and of cards
    same(day, wanted.day, `stamp ${id}`);
    if (/^(jour|haut|but|sem)-|^bal-\d/.test(id)) same(have, wanted.have.value, `stamp ${id}, how far`);
    if (/^eau-/.test(id)) same(have, Math.floor(wanted.have.value / 1000), `stamp ${id}, how far`);
    if (['printemps', 'ete', 'automne', 'hiver'].includes(id)) same(have, wanted.current, `stamp ${id}, how far`);
  }

  const trend = trendOf(weighings);
  same(trend.map(({ day }) => day), want.weight.points.map(({ day }) => day), 'days weighed');
  trend.forEach(({ kg }, i) => assert.ok(near(kg, want.weight.points[i].trend.value), `${name}: trend ${i}`));
}

test('the app and the program written from the definitions agree on 300 made-up walkers', async () => {
  const { expected } = await import('../tools/studio/expected/expected.mjs');
  for (let seed = 1; seed <= 300; seed++) compare(expected, walker(seed), `walker ${seed}`);
});
