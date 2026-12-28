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

const { addDays, daysFrom, mondayOf } = require('../src/rules/day.ts');
const { challengeOf, newFinds } = require('../src/rules/challenge.ts');
const { FINDS, SEASONS, nextFind, seasonOf } = require('../src/rules/finds.ts');

// Days from `from` to `to`, each made by a function of its date. A plain day has 6000 steps.
const usual = { steps: 6000, metres: 4200, floors: 4, minutes: 20 };
const history = (from, to, of = () => ({})) => daysFrom(from, to).map((date) => ({ date, ...usual, kcal: null, ...of(date) }));
const between = (date, from, to) => date >= from && date <= to;

const MONDAY = '2027-03-01';
const goals = [{ from: '2027-01-04', steps: 7000 }];
const asked = (more) => ({ today: MONDAY, days: history('2027-01-04', '2027-02-28'), goals, first: '2027-01-04', walks: [], can: { walks: true }, ...more });
const later = (monday, n) => addDays(monday, 7 * n);

/** The first week from MONDAY on in which this kind has its turn, with the plain history right up to its Monday. */
function weekWith(kind, more = () => ({})) {
  for (let n = 0; n < 20; n++) {
    const monday = later(MONDAY, n);
    const all = asked({ today: monday, days: history('2027-01-04', addDays(monday, -1), more) });
    const challenge = challengeOf(all);
    if (challenge?.kind === kind) return { monday, all, challenge };
  }
  throw new Error(`no week asks for ${kind}`);
}

/** The same week with days of its own after the history, seen on its Sunday. */
function played({ monday, all }, own, more = {}) {
  const days = [...all.days, ...history(monday, addDays(monday, 6), (date) => own[daysFrom(monday, date).length - 1] ?? { steps: 0 })];
  return challengeOf({ ...all, today: addDays(monday, 6), days, ...more });
}

test('each kind asks for a size that fits how one walks', () => {
  const targets = Object.fromEntries(['pas', 'jour', 'etages', 'km', 'minutes', 'fin', 'balade'].map((kind) => [kind, weekWith(kind).challenge.target]));
  // 6000 × 7 × 1.05 = 44 100; 6000 × 1.5; 28 floors × 1.1; 29 400 m × 1.05 = 30 870; 140 min × 1.1 = 154, at most 150.
  assert.deepEqual(targets, { pas: 44000, jour: 9000, etages: 31, km: 31000, minutes: 150, fin: 1, balade: 20 });
});

test('a challenge stays the same through its week, whatever is walked in it, and can be worked out again later', () => {
  // Every other day far, so that a few days more or less would move the middle one.
  const uneven = (date) => ({ steps: Number(date.slice(8)) % 2 ? 4000 : 8000 });
  const week = weekWith('pas', uneven);
  const long = history('2027-01-04', addDays(week.monday, 40), (date) => (date >= week.monday ? { steps: 20000, floors: 50 } : uneven(date)));
  for (let n = 0; n < 7; n++) {
    const seen = challengeOf({ ...week.all, today: addDays(week.monday, n), days: long.filter((day) => day.date <= addDays(week.monday, n)) });
    assert.deepEqual([seen.kind, seen.target, seen.week], ['pas', 44000, week.monday]); // 6000 is the middle of the 28 days before
  }
  const again = challengeOf({ ...week.all, today: addDays(week.monday, 6), days: long });
  assert.deepEqual([again.kind, again.target], ['pas', 44000]);
});

test('they take turns, and never the same one two weeks running, also while what can be done comes and goes', () => {
  // Floors are there for some stretches only, and the walk recorder is missing in others.
  const days = history('2027-01-04', '2028-06-04', (date) => ({ floors: Math.floor(date.slice(8) / 9) % 2 && date.slice(5, 7) % 3 ? 3 : null }));
  for (const walks of [true, false]) {
    let before = null;
    const seen = new Set();
    for (let monday = '2027-01-04'; monday <= '2028-05-29'; monday = later(monday, 1)) {
      const { kind } = challengeOf(asked({ today: monday, days: days.filter((day) => day.date < monday), can: { walks } }));
      assert.notEqual(kind, before, monday);
      before = kind;
      seen.add(kind);
    }
    // The first week's three flags never come again.
    assert.equal(challengeOf(asked({ today: '2027-01-04', days: [], can: { walks } })).kind, 'trois');
    assert.deepEqual([...seen].sort(), ['etages', 'fin', 'jour', 'km', 'minutes', 'pas', ...(walks ? ['balade'] : []), 'trois'].sort());
  }
});

test('someone who walks little is asked little', () => {
  const little = () => ({ steps: 900, metres: 600, floors: null, minutes: null });
  assert.equal(weekWith('pas', little).challenge.target, 7000);
  assert.equal(weekWith('jour', little).challenge.target, 1500);
  assert.equal(weekWith('km', little).challenge.target, 4500);
});

test('what cannot be done is passed over: no floors, no minutes, no walks here, no flag yet', () => {
  const bare = history('2027-01-04', '2027-07-04', () => ({ floors: null, minutes: null, metres: null }));
  const kinds = new Set();
  for (let monday = MONDAY; monday < '2027-07-05'; monday = later(monday, 1)) {
    kinds.add(challengeOf(asked({ today: monday, days: bare, can: { walks: false } })).kind);
  }
  assert.deepEqual([...kinds].sort(), ['fin', 'jour', 'pas']);
  const nothing = asked({ today: MONDAY, days: [], goals: [], can: { walks: false } });
  assert.equal(challengeOf(nothing), null);
});

test('after two weeks of illness less is asked than before', () => {
  const ill = (date) => (between(date, '2027-02-15', '2027-02-28') ? { steps: 500, metres: 300, floors: 0, minutes: 0 } : {});
  for (const kind of ['pas', 'jour', 'etages', 'km', 'minutes']) {
    const { monday, challenge } = weekWith(kind);
    // The same Monday, the two weeks before it spent in bed.
    const lying = (date) => (between(date, addDays(monday, -14), addDays(monday, -1)) ? ill('2027-02-20') : {});
    const after = challengeOf(asked({ today: monday, days: history('2027-01-04', addDays(monday, -1), lying) }));
    assert.equal(after.kind, kind);
    if (kind === 'minutes') assert.ok(after.target < challenge.target, `${kind} ${after.target}`);
    else assert.ok(after.target < challenge.target * 0.7, `${kind} ${after.target}`);
  }
});

test('the first week asks for flags that can still be had', () => {
  const start = (first, goal = first) => challengeOf(asked({ today: first, first, goals: [{ from: goal, steps: 7000 }], days: history('2027-02-01', first, () => ({ steps: 3000 })) }));
  for (const first of ['2027-03-01', '2027-03-04']) assert.equal(start(first).kind, 'trois', first);
  for (const first of ['2027-03-05', '2027-03-06', '2027-03-07']) assert.equal(start(first).kind, 'fin', first);
  assert.equal(challengeOf(asked({ today: '2027-03-06', first: '2027-03-06', goals: [] })), null);
  assert.equal(challengeOf(asked({ today: '2027-02-28', first: '2027-03-06' })), null);
  // Started on a Saturday: that day's flag is enough.
  const days = history('2027-02-01', '2027-03-06', (date) => ({ steps: date === '2027-03-06' ? 7200 : 3000 }));
  const saturday = challengeOf(asked({ today: '2027-03-06', first: '2027-03-06', goals: [{ from: '2027-03-06', steps: 7000 }], days }));
  assert.deepEqual([saturday.done, saturday.have, saturday.share], ['2027-03-06', 1, 1]);
});

test('a week of steps is done on the day that reaches it, and only drawn so far before', () => {
  const week = weekWith('pas');
  const half = played(week, [{ steps: 11000 }, { steps: 11000 }]);
  assert.deepEqual([half.have, half.done, half.share], [22000, null, 0.5]);
  const done = played(week, Array(6).fill({ steps: 11000 }));
  assert.deepEqual([done.have, done.done, done.share], [66000, addDays(week.monday, 3), 1]);
});

test('the other kinds count what they say', () => {
  const day = weekWith('jour');
  assert.deepEqual([played(day, [{ steps: 8999 }, { steps: 8000 }]).have, played(day, [{ steps: 8999 }]).done], [8999, null]);
  assert.equal(played(day, [{ steps: 100 }, { steps: 9000 }]).done, addDays(day.monday, 1));

  const floors = weekWith('etages');
  assert.equal(played(floors, [{ floors: 20 }, { floors: null }, { floors: 11 }]).done, addDays(floors.monday, 2));

  const walk = weekWith('balade');
  const at = (n, minutes) => ({ start: new Date(`${addDays(walk.monday, n)}T12:00:00`).getTime(), seconds: minutes * 60 });
  assert.deepEqual([played(walk, [], { walks: [at(1, 12), at(2, 19.9)] }).have, played(walk, [], { walks: [at(1, 12), at(2, 19.9)] }).done], [19, null]);
  assert.equal(played(walk, [], { walks: [at(3, 20), at(-1, 40)] }).done, addDays(walk.monday, 3));
});

test('the first week asks for the goal on three days, in any order, and a day without takes nothing away', () => {
  // The first week of somebody who began on its Monday.
  const first = (steps, more = {}) => challengeOf(asked({
    today: addDays(MONDAY, steps.length - 1), first: MONDAY, goals: [{ from: MONDAY, steps: 7000 }],
    days: history(MONDAY, addDays(MONDAY, steps.length - 1), (date) => ({ steps: steps[daysFrom(MONDAY, date).length - 1] })), ...more,
  }));
  assert.deepEqual([first([7000, 100, 7000, 100]).have, first([7000, 100, 7000, 100]).done], [2, null]);
  const done = first([7000, 100, 100, 7000, 100, 7000, 7000]);
  assert.deepEqual([done.kind, done.target, done.have, done.share, done.done], ['trois', 3, 4, 1, addDays(MONDAY, 5)]);
  // Today counts as soon as it has the goal.
  assert.equal(first([100, 7000, 7000, 7000]).done, addDays(MONDAY, 3));
});

test('a flag on the weekend, and no other day, and the bar shows how near it is', () => {
  const week = weekWith('fin');
  const flag = { steps: 7000 };
  assert.equal(played(week, [flag, flag, flag, flag, flag]).done, null);
  const near = played(week, [flag, flag, flag, flag, flag, { steps: 3500 }]);
  assert.deepEqual([near.done, near.have, near.share], [null, 0, 0.5]);
  assert.equal(played(week, [{}, {}, {}, {}, {}, { steps: 10 }, flag]).done, addDays(week.monday, 6));
});

test('each done week brings one find, in the order of its season, and none is taken back', () => {
  const days = history('2027-01-04', '2027-03-28', () => ({ steps: 12000, floors: 9, metres: 9000, minutes: 40 }));
  const walks = days.map(({ date }) => ({ start: new Date(`${date}T12:00:00`).getTime(), seconds: 1800 }));
  // Each week twice the one before: more than is ever asked, so every week is done.
  const rising = days.map((day, i) => {
    const twice = 2 ** Math.floor(i / 7);
    return { ...day, steps: 7000 * twice, floors: 4 * twice, metres: 5000 * twice, minutes: 30 * twice };
  });
  const all = { ...asked({ today: '2027-03-28', days: rising, walks }), found: [] };
  const found = newFinds(all);
  assert.equal(found.length, 12);
  assert.deepEqual(found.map((find) => mondayOf(find.day)), Array.from({ length: 12 }, (_, i) => later('2027-01-04', i)));
  assert.deepEqual(found.map((find) => find.id), [...FINDS.filter((f) => f.season === 'hiver').slice(0, 8), ...FINDS.filter((f) => f.season === 'printemps').slice(0, 4)].map((f) => f.id));
  assert.equal(newFinds({ ...all, found }), null);
  // Health forgets everything: what is kept stays.
  assert.equal(newFinds({ ...all, days: [], walks: [], found }), null);
  // Only one is missing: it comes back in its place, the others untouched.
  const gap = newFinds({ ...all, found: found.filter((_, i) => i !== 3) });
  assert.equal(gap.length, 12);
  assert.deepEqual(gap.map((find) => find.day), found.map((find) => find.day));
});

test('a week that was not done brings nothing', () => {
  const days = history('2027-01-04', '2027-03-28', () => ({ steps: 0, floors: 0, metres: 0, minutes: 0 }));
  assert.equal(newFinds({ ...asked({ today: '2027-03-28', days }), found: [] }), null);
});

test('there are 52 finds, 13 a season, each with its own id', () => {
  assert.equal(FINDS.length, 52);
  assert.equal(new Set(FINDS.map((find) => find.id)).size, 52);
  for (const season of SEASONS) assert.equal(FINDS.filter((find) => find.season === season).length, 13);
  for (const { id } of FINDS) assert.match(id, /^[a-z]+(-[a-z]+)*$/);
});

test('the next find is the first of the season that one does not have, else of the season that comes', () => {
  assert.deepEqual(['2026-12-01', '2027-02-28', '2027-03-01', '2027-08-31', '2027-09-01', '2027-11-30'].map(seasonOf), ['hiver', 'hiver', 'printemps', 'ete', 'automne', 'automne']);
  const winter = FINDS.filter((find) => find.season === 'hiver');
  assert.equal(nextFind([], '2027-01-04'), winter[0]);
  assert.equal(nextFind([winter[0], winter[2]], '2027-01-04'), winter[1]);
  assert.equal(nextFind([], '2027-07-05').season, 'ete');
  assert.equal(nextFind(winter, '2027-02-22').season, 'printemps');
  assert.equal(nextFind(FINDS, '2027-02-22'), null);
});

test('ten years of history are looked through in less than a tenth of a second', () => {
  const days = history('2017-01-02', '2027-03-28');
  const all = { ...asked({ today: '2027-03-28', days, first: '2017-01-02', goals: [{ from: '2017-01-02', steps: 7000 }] }), found: [] };
  const quickest = Math.min(...Array.from({ length: 5 }, () => {
    const start = process.hrtime.bigint();
    newFinds(all);
    return Number(process.hrtime.bigint() - start) / 1e6;
  }));
  assert.ok(quickest < 100, `${quickest} ms`);
});

test('whoever walks the advised 150 minutes a week already is not asked for them', () => {
  const active = history('2027-01-04', '2027-06-06', () => ({ minutes: 40 }));
  for (let monday = MONDAY; monday <= '2027-06-07'; monday = later(monday, 1)) {
    assert.notEqual(challengeOf(asked({ today: monday, days: active.filter((day) => day.date < monday) })).kind, 'minutes', monday);
  }
});

test('a done week is still written down when all the finds have been had', () => {
  const days = history('2027-01-04', '2027-03-28', () => ({ steps: 12000 }));
  const before = FINDS.map(({ id }, i) => ({ id, day: addDays('2025-01-06', 7 * i) }));
  const found = newFinds({ ...asked({ today: '2027-03-28', days }), found: before });
  assert.ok(found.length > before.length, 'the count goes on');
  assert.equal(newFinds({ ...asked({ today: '2027-03-28', days }), found }), null);
});
