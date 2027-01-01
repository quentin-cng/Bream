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
globalThis.window = globalThis; // pieces.js is a script of the island's page

const { addDays, daysFrom } = require('../src/rules/day.ts');
const { GROUPS, stampsOf, withKept } = require('../src/rules/stamps.ts');

const today = '2026-12-26'; // a Saturday, in winter
const dayAt = (date, steps, more = {}) => ({ date, steps, metres: null, floors: null, minutes: null, kcal: null, ...more });
// Days from `from` on, one for each number of steps.
const walk = (from, list) => list.map((steps, i) => dayAt(addDays(from, i), steps));
const times = (n, steps) => Array(n).fill(steps);
const goals = [{ from: '2026-01-01', steps: 5000 }];
const island = (ids, paint = 99999) => ({ pieces: ids.map((id, i) => ({ id, x: 0, y: i, paint, order: i })) });

const stamps = (asked) => Object.fromEntries(
  stampsOf({ days: [], today, goals: [], rest: 2, island: null, ...asked }).map((stamp) => [stamp.id, stamp]),
);
// Not yet with one less, earned on that day with all of it.
const reaches = (id, need, below, at, day) => {
  assert.deepEqual(stamps(below)[id].day, null, `${id} just below`);
  assert.deepEqual(stamps(at)[id].day, day, `${id} just reached`);
  assert.equal(stamps(at)[id].need, need);
};

test('there are 36 stamps; walks and cards are only there with their features', () => {
  const ids = GROUPS.flatMap((group) => group.ids);
  assert.equal(new Set(ids).size, 36);
  assert.deepEqual(Object.keys(stamps({ walks: [], sent: [], received: [] })), ids);
  assert.deepEqual(Object.keys(stamps({})), ids.filter((id) => !/^(bal|carte)-/.test(id)));
});

test('an empty history earns nothing', () => {
  for (const stamp of Object.values(stamps({ walks: [], sent: [], received: [] }))) {
    assert.equal(stamp.day, null, stamp.id);
    assert.equal(stamp.have, 0, stamp.id);
  }
  const unread = stamps({ days: walk('2026-12-20', [null, null, null]), goals });
  assert.ok(Object.values(unread).every((stamp) => stamp.day === null && stamp.have === 0));
});

test('one day: 5 000, 10 000, 20 000 and 30 000 steps, on the first day that had them', () => {
  for (const [id, need] of [['jour-5', 5000], ['jour-10', 10000], ['jour-20', 20000], ['jour-30', 30000]]) {
    reaches(id, need, { days: walk('2026-03-02', [need - 1, need - 1]) }, { days: walk('2026-03-02', [need - 1, need, need + 5]) }, '2026-03-03');
  }
  assert.equal(stamps({ days: walk('2026-03-02', [7000, 2000]) })['jour-10'].have, 7000);
  // Today counts, and a day after it does not.
  assert.equal(stamps({ days: walk(today, [6000]) })['jour-5'].day, today);
  assert.equal(stamps({ days: walk(addDays(today, 1), [6000]) })['jour-5'].day, null);
});

test('all the distance, in the order of the days', () => {
  const needs = { 'eau-0': 42, 'eau-1': 125, 'eau-2': 777, 'eau-3': 1006, 'eau-4': 2850, 'eau-5': 6650 };
  const of = (...list) => ({ days: list.map((metres, i) => dayAt(addDays('2026-03-02', i), 100, { metres })) });
  for (const [id, km] of Object.entries(needs)) {
    reaches(id, km, of(km * 500, km * 500 - 1), of(km * 500, km * 500 - 1, 1), '2026-03-04');
    assert.equal(stamps(of(km * 1000 - 1))[id].have, km - 1, 'rounded down to whole kilometres');
  }
});

test('all the floors', () => {
  const of = (...list) => ({ days: list.map((floors, i) => dayAt(addDays('2026-03-02', i), 100, { floors })) });
  for (const [id, need] of [['haut-1', 110], ['haut-2', 1602], ['haut-3', 2950]]) {
    reaches(id, need, of(need - 1), of(need - 1, null, 1), '2026-03-04');
  }
});

test('days with the goal that held on them', () => {
  for (const [id, need] of [['but-1', 1], ['but-10', 10], ['but-50', 50], ['but-150', 150]]) {
    const days = walk('2026-03-01', times(need, 5000));
    reaches(id, need, { days: days.slice(1), goals }, { days, goals }, addDays('2026-03-01', need - 1));
  }
  // Before the first goal a day is neither reached nor missed; a higher goal holds from its own day on.
  const days = walk('2026-03-01', [9000, 6000, 6000]);
  const later = [{ from: '2026-03-02', steps: 5000 }, { from: '2026-03-03', steps: 8000 }];
  assert.equal(stamps({ days, goals: later })['but-1'].day, '2026-03-02');
  assert.equal(stamps({ days, goals: later })['but-10'].have, 1);
  assert.equal(stamps({ days, goals: [] })['but-1'].day, null);
});

test('full weeks, in any order, on the day that filled them', () => {
  // Weeks of five goal days, with an empty week between them. 5 January 2026 is a Monday.
  const weeks = (n, last = 5) => Array.from({ length: n }, (_, i) => walk(addDays('2026-01-05', 14 * i), times(i === n - 1 ? last : 5, 5000))).flat();
  for (const [id, need] of [['sem-1', 1], ['sem-4', 4], ['sem-12', 12], ['sem-40', 40]]) {
    const day = addDays('2026-01-05', 14 * (need - 1) + 4); // the Friday of the last one
    reaches(id, need, { days: weeks(need, 4), goals, today: '2028-01-01' }, { days: weeks(need), goals, today: '2028-01-01' }, day);
  }
});

test('the rest days decide what fills a week', () => {
  const days = walk('2026-03-02', [5000, 5000, 100, 5000, 100, 100, 5000]); // four goal days
  assert.equal(stamps({ days, goals, rest: 2 })['sem-1'].day, null);
  assert.equal(stamps({ days, goals, rest: 3 })['sem-1'].day, '2026-03-08');
  assert.equal(stamps({ days, goals, rest: 5 })['sem-1'].day, '2026-03-03');
  assert.equal(stamps({ days, goals, rest: 0 })['sem-1'].day, null);
  assert.equal(stamps({ days: walk('2026-03-02', times(7, 5000)), goals, rest: 0 })['sem-1'].day, '2026-03-08');
});

test('ten days with the goal in one season', () => {
  for (const [id, from] of [['printemps', '2026-03-01'], ['ete', '2026-06-01'], ['automne', '2026-09-01']]) {
    const days = walk(from, times(10, 5000));
    reaches(id, 10, { days: days.slice(1), goals }, { days, goals }, addDays(from, 9));
  }
  // The last days of May and the first of June are two seasons.
  const split = stamps({ days: walk('2026-05-27', times(12, 5000)), goals, today: '2026-06-07' });
  assert.equal(split.printemps.day, null);
  assert.equal(split.ete.day, null);
  assert.equal(split.ete.have, 7);
  assert.equal(split.printemps.have, 0, 'a season that is over starts anew');
});

test('a winter goes over the new year, and another year does not add to it', () => {
  const over = walk('2025-12-27', times(10, 5000)); // to 5 January 2026
  assert.equal(stamps({ days: over, goals: [{ from: '2025-01-01', steps: 5000 }], today: '2026-02-01' }).hiver.day, '2026-01-05');
  // January and February 2026 belong to the winter before; December 2026 begins a new one.
  const two = [...walk('2026-02-20', times(6, 5000)), ...walk('2026-12-01', times(6, 5000))];
  assert.equal(stamps({ days: two, goals }).hiver.day, null);
  assert.equal(stamps({ days: two, goals }).hiver.have, 6);
});

test('painted drawings of the island, today: the island keeps no dates', () => {
  const ids = ['grove', 'garden', 'pond', 'puits', 'etal', 'verger', 'fontaine', 'serre', 'chaumiere', 'kiosque', 'botte', 'boulangerie', 'cabane', 'moulin', 'montgolfiere', 'phare', 'observatoire', 'prairie', 'house'];
  for (const [id, need] of [['ile-1', 1], ['ile-5', 5], ['ile-10', 10], ['ile-19', 19]]) {
    reaches(id, need, { island: island(ids.slice(0, need - 1)) }, { island: island(ids.slice(0, need)) }, today);
  }
  // Half a step short is painted, a step short is not; a house that is being made larger keeps its colour.
  assert.equal(stamps({ island: island(['grove'], 1499.6) })['ile-1'].day, today);
  assert.equal(stamps({ island: island(['grove'], 1499) })['ile-1'].day, null);
  assert.equal(stamps({ island: island(['maison-2'], 0) })['ile-1'].day, today);
  assert.equal(stamps({ island: island(['of-another-day']) })['ile-1'].day, null);
  // All islands count, but not what one finds on coming to another.
  const found = [0, 1, 2].map((order) => ({ id: 'grove', x: 0, y: order, paint: 1500, order }));
  const japon = { pieces: [...found, { id: 'puits', x: 1, y: 1, paint: 1500, order: 7 }], shelf: [{ id: 'verger', paint: 2500, order: 8 }] };
  assert.equal(stamps({ island: { ...island(['grove', 'garden', 'pond']), isle: 'home', isles: { japon } } })['ile-5'].have, 5);
  assert.equal(stamps({ island: { ...japon, isle: 'japon', isles: { home: island(['grove', 'garden', 'pond']) } } })['ile-5'].have, 5);
  // One that was put away keeps its colours.
  assert.equal(stamps({ island: { ...island(ids.slice(0, 4)), shelf: [{ id: 'phare', paint: 7500, order: 9 }] } })['ile-5'].day, today);
});

test('walks and cards', () => {
  const walks = (n, metres = 1000) => Array.from({ length: n }, (_, i) => ({ day: addDays('2026-03-01', i), metres })).reverse();
  for (const [id, need] of [['bal-1', 1], ['bal-10', 10], ['bal-50', 50]]) {
    reaches(id, need, { walks: walks(need - 1) }, { walks: walks(need) }, addDays('2026-03-01', need - 1));
  }
  reaches('bal-long', 10, { walks: walks(3, 9999) }, { walks: [{ day: '2026-03-05', metres: 10000 }] }, '2026-03-05');
  assert.equal(stamps({ walks: walks(1, 4290) })['bal-long'].have, 4.2);
  reaches('carte-1', 1, { sent: [] }, { sent: ['2026-04-02'] }, '2026-04-02');
  reaches('carte-2', 1, { received: [] }, { received: ['2026-05-02', '2026-04-03'] }, '2026-04-03');
});

test('back after three days or more without steps', () => {
  reaches('retour', 1, { days: walk('2026-03-02', [4000, null, 0, 4000]) }, { days: walk('2026-03-02', [4000, null, 0, null, 4000]) }, '2026-03-06');
  // Days before the first steps of the record are no absence, and staying away is not yet coming back.
  assert.equal(stamps({ days: walk('2026-03-02', [null, null, null, null, 4000]) }).retour.day, null);
  assert.equal(stamps({ days: walk('2026-12-20', [4000, 0, 0, 0, 0, 0, 0]) }).retour.day, null);
});

test('before the first goal what was walked counts, but no day with a goal', () => {
  const days = daysFrom('2026-01-01', today).map((date) => dayAt(date, 12000, { metres: 8000, floors: 6 }));
  const found = stamps({ days, island: island(['grove']) });
  for (const id of ['jour-5', 'jour-10', 'eau-0', 'eau-3', 'eau-4', 'haut-1', 'haut-2', 'ile-1']) assert.ok(found[id].day, id);
  for (const id of ['but-1', 'sem-1', 'hiver', 'ete']) assert.equal(found[id].day, null, id);
});

test('a stamp once written down stays, with the earlier day', () => {
  const list = [{ id: 'jour-5', day: '2026-03-03', have: 1, need: 1 }, { id: 'sem-1', day: null, have: 0, need: 1 }, { id: 'but-1', day: '2026-02-01', have: 1, need: 1 }, { id: 'hiver', day: null, have: 0, need: 10 }];
  const kept = { 'jour-5': '2026-03-01', 'sem-1': '2026-01-09', 'but-1': '2026-02-04', 'of-another-day': '2025-01-01' };
  const { stamps: merged, news } = withKept(list, kept);
  assert.deepEqual(merged.map((stamp) => stamp.day), ['2026-03-01', '2026-01-09', '2026-02-01', null]);
  assert.deepEqual(news, { ...kept, 'but-1': '2026-02-01' });
  assert.equal(withKept(merged, news).news, null);
});

test('ten years of history take less than 30 ms', () => {
  const days = daysFrom('2016-12-27', today).map((date, i) => dayAt(date, 3000 + (i % 11) * 900, { metres: 2000, floors: 3 }));
  const held = daysFrom('2016-12-27', today).filter((_, i) => i % 7 === 0).map((from, i) => ({ from, steps: 4000 + (i % 3) * 500 }));
  const asked = { days, today, goals: held, rest: 2, island: island(['grove', 'garden', 'pond']), walks: [], sent: [], received: [] };
  // The quickest of twenty runs, so that a busy machine does not count.
  const quickest = Math.min(...Array.from({ length: 20 }, () => {
    const start = process.hrtime.bigint();
    stampsOf(asked);
    return Number(process.hrtime.bigint() - start) / 1e6;
  }));
  assert.ok(quickest < 30, `${quickest} ms`);
});

const { nearest, newest } = require('../src/rules/stamps.ts');

const one = (id, day, have = 0, need = 1) => ({ id, day, have, need });

test('the newest stamps come first, of one day the one that asked for more', () => {
  const all = [one('jour-5', '2026-03-01'), one('jour-10', '2026-05-01'), one('jour-20', null), one('but-1', '2026-03-01'), one('but-10', '2026-04-01')];
  assert.deepEqual(newest(all, 3).map(({ id }) => id), ['jour-10', 'but-10', 'but-1']);
  assert.deepEqual(newest([one('jour-5', null)], 3), []);
});

test('the nearest stamps are those with the largest share, else the first of each group', () => {
  const none = stampsOf({ days: [], today, goals: [], rest: 2, island: null, walks: [], sent: [], received: [] });
  assert.deepEqual(nearest(none, 3).map(({ id }) => id), ['jour-5', 'eau-0', 'haut-1']);
  const some = [one('jour-5', '2026-01-01', 5000, 5000), one('jour-10', null, 8000, 10000), one('eau-0', null, 2, 42), one('but-10', null, 9, 10), one('sem-1', null)];
  assert.deepEqual(nearest(some, 3).map(({ id }) => id), ['but-10', 'jour-10', 'eau-0']);
});
