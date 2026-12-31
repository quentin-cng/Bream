// Every step once: Health, which hears late, beside the walks of the app, which counted their own.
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

const { ahead, withWalks } = require('../src/walk/counted.ts');
const { briskWeek } = require('../src/rules/brisk.ts');
const { justPainted } = require('../src/rules/painted.ts');

const TODAY = '2026-12-26';
const NOW = new Date(2026, 11, 26, 18, 0).getTime();
const day = (date, steps, more = {}) => ({ date, steps, metres: null, floors: null, minutes: null, kcal: null, ...more });
const none = { phase: 'none', steps: null };
const aim = { steps: 2000, piece: null, day: TODAY, base: 5000 };

// Health with a number for today that the test changes, a walker and the kept walks.
function world(t, { health, going = none, kept = {} }) {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const it = { health, yesterday: 4000, going, kept: { walks: [], aim: null, late: null, gone: {}, ...kept }, changed: [], fired: 0 };
  it.source = withWalks({
    hours: async () => { const hours = Array(24).fill(null); if (it.health !== null) hours[9] = it.health; return hours; },
    days: async (from, to) => [day('2026-12-25', it.yesterday), day(TODAY, it.health, it.more)].filter(({ date }) => date >= from && date <= to),
    since: async () => it.health,
    watch: () => () => {},
  }, { get: () => it.going, watch: (changed) => { it.changed.push(changed); return () => { it.changed = []; }; } }, { get: () => it.kept });
  it.today = async () => (await it.source.days('2026-12-25', TODAY))[1].steps;
  return it;
}

test('while Health is behind the walk that goes, the walk’s count holds; once it has caught up, Health’s', async (t) => {
  const it = world(t, { health: 5000, going: { phase: 'on', start: NOW - 600_000, steps: 900, metres: 650, kcal: 30 }, kept: { aim } });
  assert.equal(await it.today(), 5900);
  assert.equal(await it.source.since(0), 5900);
  it.health = 5400;
  assert.equal(await it.today(), 5900);
  it.health = 6100; // the watch had more
  t.mock.timers.setTime(NOW + 15_000); // what Health said is good for so long during a walk
  assert.equal(await it.today(), 6100);
  assert.equal(await it.source.since(0), 6100);
  assert.equal((await it.source.days('2026-12-25', TODAY))[0].steps, 4000); // no other day
});

test('while a walk counts its steps the island asks every two seconds, and Health a few times a minute', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const going = { phase: 'on', start: NOW, steps: 0, metres: 0, kcal: 0 };
  const calls = { days: 0, since: 0 };
  let [counted, refuses, news] = [5000, false, null];
  const source = withWalks({
    days: async (from, to) => { calls.days += 1; assert.equal(from, to); if (refuses) throw new Error('refused'); return [day(TODAY, counted)]; },
    since: async () => { calls.since += 1; if (refuses) throw new Error('refused'); return counted; },
    connect: async () => 'asked',
    watch: (changed) => { news = changed; return () => {}; },
  }, { get: () => going, watch: () => () => {} }, { get: () => ({ walks: [], aim, late: null, gone: {} }) });
  source.watch(() => {});
  const { answerIsland } = require('../src/game/answerIsland.ts');
  const ask = () => answerIsland({ type: 'steps', since: 0 }, source);
  for (let second = 0; second < 60; second += 2) {
    t.mock.timers.setTime(NOW + second * 1000);
    going.steps = second * 2;
    assert.deepEqual(await ask(), { type: 'steps', since: 0, total: 5000 + second * 2, today: 5000 + second * 2 });
  }
  assert.deepEqual(calls, { days: 4, since: 4 }); // and not 60 and 30

  // What Health hears of meanwhile is asked for at once, and a refusal is not held.
  counted = 5900;
  news();
  assert.equal((await ask()).total, 5900);
  news();
  refuses = true;
  assert.equal((await ask()).failed, true);
  refuses = false;
  assert.equal((await ask()).total, 5900);

  // Without a walk nothing is held: each question is one, but for those asked together.
  going.phase = 'paused';
  Object.assign(calls, { days: 0, since: 0 });
  await ask();
  await ask();
  assert.deepEqual(calls, { days: 2, since: 2 });
  await Promise.all([ask(), source.since(0), source.since(0)]);
  assert.deepEqual(calls, { days: 3, since: 3 });
});

test('an answer that never comes is not waited for for ever', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  let lost = true;
  const answer = (value) => (lost ? new Promise(() => {}) : Promise.resolve(value));
  const source = withWalks({ days: () => answer([day(TODAY, 10)]), since: () => answer(10) }, { get: () => none }, { get: () => ({ walks: [], aim: null, late: null, gone: {} }) });
  void source.since(0);
  lost = false;
  t.mock.timers.setTime(NOW + 15_000);
  assert.equal(await source.since(0), 10);
});

test('a walk that is over holds for half an hour, or until Health has it', async (t) => {
  const late = { day: TODAY, base: 5000, walked: 1000, until: NOW + 60_000 };
  const it = world(t, { health: 5200, kept: { late } });
  assert.equal(await it.today(), 6000);
  it.health = 6000;
  assert.equal(await it.today(), 6000);
  it.health = 5200;
  t.mock.timers.setTime(NOW + 60_001);
  assert.equal(await it.today(), 5200);
});

test('the way, the energy and the hour of now belong to the steps that Health does not show yet', async (t) => {
  const walk = { start: NOW - 600_000, steps: 1000, metres: 800, kcal: 40 };
  const it = world(t, { health: 5600, going: { phase: 'on', ...walk }, kept: { aim } });
  it.more = { metres: 4000, kcal: 200 };
  const today = async () => { const [{ steps, metres, kcal, minutes }] = await it.source.days(TODAY, TODAY); return [steps, metres, kcal, minutes]; };
  assert.deepEqual(await today(), [6000, 4320, 216, null]);
  const hours = async () => { const all = await it.source.hours(TODAY); return [all[9], all[18], all[17]]; };
  assert.deepEqual((await it.source.hours('2026-12-25')).slice(17, 19), [null, null], 'nothing is put into the same hour of a day that is over');
  assert.deepEqual(await hours(), [5600, 400, null]);

  Object.assign(it, { going: none, kept: { ...it.kept, walks: [walk], aim: null, late: { day: TODAY, base: 5000, walked: 1000, until: NOW + 60_000 } } });
  assert.deepEqual(await today(), [6000, 4320, 216, null]);
  it.health = 6000; // caught up
  assert.deepEqual(await today(), [6000, 4000, 200, null]);
  assert.deepEqual(await hours(), [6000, 0, null]);

  Object.assign(it, { health: 5600, more: {} }); // only the steps may be read
  assert.deepEqual(await today(), [6000, null, null, null]);
});

test('where Health shows nothing a walk stands in the hour it began', async (t) => {
  const it = world(t, { health: null, kept: { walks: [{ start: NOW - 3 * 3_600_000, steps: 1200, metres: 900, kcal: 40 }, { start: NOW - 30 * 3_600_000, steps: 700, metres: 1, kcal: 1 }] } });
  const all = await it.source.hours(TODAY);
  assert.deepEqual([all[15], all.filter((steps) => steps !== null).length], [1200, 1]);
});

test('a walk begun before midnight says nothing of the new day, nor does one without a sensor', () => {
  const going = { phase: 'on', steps: 900 };
  assert.equal(ahead({ day: '2026-12-27', health: 10, now: NOW, going, kept: { aim, late: null } }), 0);
  assert.equal(ahead({ day: TODAY, health: 5000, now: NOW, going: { phase: 'on', steps: null }, kept: { aim, late: null } }), 0);
  assert.equal(ahead({ day: TODAY, health: 5000.9, now: NOW, going, kept: { aim, late: null } }), 900);
});

test('where Health shows nothing the walks of the app are what there is, and only then', async (t) => {
  const walks = [
    { start: NOW - 3_600_000, steps: 1200, metres: 900, kcal: 40 },
    { start: NOW - 30 * 3_600_000, steps: 700, metres: 500, kcal: 20 }, // yesterday
  ];
  const it = world(t, { health: null, kept: { walks } });
  const [, today] = await it.source.days('2026-12-25', TODAY);
  assert.deepEqual([today.steps, today.metres, today.kcal, today.floors], [1200, 900, 40, null]);
  assert.equal(await it.source.since(NOW - 2 * 3_600_000), 1200);
  assert.equal(await it.source.since(0), 1900);
  it.going = { phase: 'on', start: NOW - 60_000, steps: 100, metres: 70, kcal: 3 };
  assert.equal(await it.today(), 1300);
  it.health = 1100;
  it.going = none;
  assert.equal(await it.today(), 1100);
});

test('a walk that is not kept, or was deleted, was walked all the same where Health shows nothing', async (t) => {
  const it = world(t, { health: null, kept: { walks: [{ start: NOW - 3_600_000, steps: 1200, metres: 900, kcal: 40 }], gone: { '2026-12-25': 700, [TODAY]: 80 } } });
  it.yesterday = null;
  assert.equal(await it.today(), 1280);
  assert.equal((await it.source.days('2026-12-25', TODAY))[0].steps, 700);
  assert.equal(await it.source.since(new Date(2026, 11, 26).getTime()), 1280);
  assert.equal(await it.source.since(0), 1980);
  it.health = 1100;
  assert.equal(await it.today(), 1100); // Health has them
});

test('at its end a walk is kept a moment before it is over: once is enough', async (t) => {
  const walk = { start: NOW - 600_000, steps: 900, metres: 650, kcal: 30 };
  const it = world(t, { health: null, going: { phase: 'paused', ...walk, start: walk.start + 400 }, kept: { walks: [walk] } });
  assert.equal(await it.source.since(0), 900);
});

test('without a walk and without Health there is nothing: no number is made up', async (t) => {
  const it = world(t, { health: null });
  assert.equal(await it.today(), null);
  assert.equal(await it.source.since(0), null);
});

test('it is told anew when a walk begins, stops or goes on, not at every step of it', (t) => {
  const it = world(t, { health: 5000 });
  let told = 0;
  const stop = it.source.watch(() => { told += 1; });
  const go = (going) => { it.going = going; it.changed.forEach((changed) => changed()); };
  go({ phase: 'on', steps: 0 });
  go({ phase: 'on', steps: 40 });
  go({ phase: 'paused', steps: 40 });
  assert.equal(told, 2);
  stop();
  assert.equal(it.changed.length, 0);
});

test('brisk minutes of the week: of each day the greater of Health’s and the walks’, never both', () => {
  const days = [day('2026-12-20', 1, { minutes: 90 }), day('2026-12-21', 1, { minutes: 20 }), day('2026-12-22', 1, { minutes: 5 }), day(TODAY, 1, { minutes: 12.6 })];
  const walks = [
    { start: new Date(2026, 11, 22, 9).getTime(), brisk: 10 }, { start: new Date(2026, 11, 22, 18).getTime(), brisk: 4 },
    { start: new Date(2026, 11, 24, 18).getTime(), brisk: 7 }, { start: new Date(2026, 11, 25, 18).getTime(), brisk: null }, { start: new Date(2026, 11, 26, 9).getTime() },
  ];
  assert.equal(briskWeek({ today: TODAY, days, walks }), 53); // 20 + 14 + 7 + 12.6; Sunday the 20th was last week
  assert.equal(briskWeek({ today: TODAY, days: [], walks: [] }), 0);
});

test('a drawing that became whole, and who moved in; not one that was whole before, nor the first state of all', () => {
  const prices = { house: 3000, moulin: 6000 };
  const state = (house, moulin, who) => ({ pieces: [{ id: 'house', paint: house, order: 3 }, { id: 'moulin', paint: moulin, order: 4 }], who });
  assert.equal(justPainted(null, state(3000, 6000, []), prices), null);
  assert.equal(justPainted(state(3000, 5000, ['leonie']), state(3000, 5900, ['leonie']), prices), null);
  assert.deepEqual(justPainted(state(3000, 5000, ['leonie']), state(3000, 6000, ['leonie', 'basile']), prices), { id: 'moulin', order: 4, who: 'basile' });
  assert.deepEqual(justPainted(state(2000, 5000, []), state(3000, 6000, ['leonie', 'basile']), prices), { id: 'moulin', order: 4, who: 'leonie' });
  // Three houses, of which the last is being painted: the others are no news.
  const houses = (last) => ({ pieces: [3000, 3000, last].map((paint, order) => ({ id: 'house', paint, order })), who: [] });
  assert.equal(justPainted(houses(2305), houses(2305), prices), null);
  assert.deepEqual(justPainted(houses(2305), houses(3000), prices), { id: 'house', order: 2, who: null });
});
