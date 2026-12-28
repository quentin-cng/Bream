// The sources of the phones, each over a false native part.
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

const { source: none } = require('../src/health/here.ts');
const { healthKit } = require('../src/health/healthKit.ts');
const { healthConnect } = require('../src/health/healthConnect.ts');

const nothing = (date) => ({ date, steps: null, metres: null, floors: null, minutes: null, kcal: null });
const locked = () => { throw Object.assign(new Error('Health is locked'), { code: 'ERR_HEALTH_LOCKED' }); };
const quiet = (t) => t.mock.method(console, 'warn', () => {});

test('without a phone there is no Health and no phone module is loaded', async () => {
  for (const source of [none, healthKit(null)]) {
    assert.equal(source.example, false);
    assert.equal(await source.status(), 'none');
    assert.equal(await source.connect(), 'none');
    assert.equal(await source.since(0), null);
    assert.deepEqual(await source.days('2026-09-21', '2026-09-22'), [nothing('2026-09-21'), nothing('2026-09-22')]);
    assert.deepEqual(await source.hours('2026-09-21'), Array(24).fill(null));
    assert.equal(await source.begins(), null);
    source.watch(() => assert.fail('nothing can change'))();
  }
  assert.ok(!Object.keys(require.cache).some((name) => /react-native|BreamHealth/.test(name)));
});

// ---- Apple Health

const apple = (parts = {}) => healthKit({
  isAvailable: async () => true,
  getAuthorizationStatus: async () => 'unnecessary',
  requestAuthorization: async () => {},
  getStepsSince: async () => ({ steps: null }),
  ...parts,
});

test('a finished request to Apple Health is not a yes, and nothing seen stays null', async () => {
  let requests = 0;
  const source = apple({
    getAuthorizationStatus: async () => (requests ? 'unnecessary' : 'should-request'),
    requestAuthorization: async () => { requests += 1; },
    getDays: async () => [nothing('2026-09-21')],
  });
  assert.equal(await source.status(), 'new');
  assert.equal(requests, 0);
  assert.equal(await source.connect(), 'asked');
  assert.equal(await source.status(), 'asked');
  assert.equal(await source.since(0), null);
  assert.deepEqual(await source.days('2026-09-21', '2026-09-21'), [nothing('2026-09-21')]);
});

test('what Apple Health says of the question is passed on, and its failures are told as error', async (t) => {
  quiet(t);
  const plain = { 'should-request': 'new', unnecessary: 'asked', unknown: 'error', unavailable: 'none' };
  for (const [apples, ours] of Object.entries(plain)) {
    assert.equal(await apple({ getAuthorizationStatus: async () => apples }).status(), ours, apples);
  }
  const absent = apple({ isAvailable: async () => false, requestAuthorization: async () => assert.fail('not to be asked') });
  assert.equal(await absent.status(), 'none');
  assert.equal(await absent.connect(), 'none');
  const failed = apple({ getAuthorizationStatus: async () => locked(), requestAuthorization: async () => locked() });
  assert.equal(await failed.status(), 'error');
  assert.equal(await failed.connect(), 'error');
});

test('a number of Apple Health that cannot be one is refused', async () => {
  const day = { ...nothing('2026-09-21'), steps: 0, metres: 3, floors: 1, minutes: 2, kcal: 4 };
  const days = (found) => apple({ getDays: async () => found }).days('2026-09-21', '2026-09-21');
  assert.deepEqual(await days([day]), [day]);
  for (const bad of [-1, NaN, Infinity, 1.5, undefined, '12']) {
    await assert.rejects(apple({ getStepsSince: async () => ({ steps: bad }) }).since(0), /Invalid Apple Health/, String(bad));
    for (const field of ['steps', 'metres', 'floors', 'minutes', 'kcal']) {
      await assert.rejects(days([{ ...day, [field]: bad }]), /Invalid Apple Health/, `${field} ${bad}`);
    }
    await assert.rejects(apple({ getHours: async () => [bad, ...Array(23).fill(null)] }).hours('2026-09-21'), /Invalid Apple Health/, String(bad));
  }
  for (const found of [[], [day, day], [{ ...day, date: '2026-09-22' }], null]) await assert.rejects(days(found), /Invalid Apple Health days/);
  for (const length of [23, 25]) {
    await assert.rejects(apple({ getHours: async () => Array(length).fill(null) }).hours('2026-09-21'), /Invalid Apple Health hours/);
  }
  for (const bad of ['2026-02-30', 'yesterday', 20260921, undefined]) {
    await assert.rejects(apple({ getFirstDay: async () => bad }).begins(), /Invalid Apple Health first day/, String(bad));
  }
  for (const good of ['2026-09-21', null]) assert.equal(await apple({ getFirstDay: async () => good }).begins(), good);
});

test('Apple Health is asked for exactly the moment and the days, and its errors are not swallowed', async () => {
  const asked = [];
  const source = apple({
    getStepsSince: async (moment) => { asked.push(moment); return { steps: 18500 }; },
    getDays: async (from, to) => { asked.push(`${from} ${to}`); return [nothing(from), nothing(to)]; },
    getHours: async (day) => { asked.push(day); return Array(24).fill(1); },
  });
  assert.equal(await source.since(1234), 18500);
  await source.days('2026-09-21', '2026-09-22');
  assert.deepEqual(await source.days('2026-09-22', '2026-09-21'), [], 'Apple is not asked for no days');
  assert.deepEqual(await source.hours('2026-09-21'), Array(24).fill(1));
  assert.deepEqual(asked, [1234, '2026-09-21 2026-09-22', '2026-09-21']);

  const dark = apple({ getStepsSince: async () => locked(), getDays: async () => locked(), getHours: async () => locked(), getFirstDay: async () => locked() });
  for (const work of [dark.since(0), dark.days('2026-09-21', '2026-09-21'), dark.hours('2026-09-21'), dark.begins()]) {
    await assert.rejects(work, { code: 'ERR_HEALTH_LOCKED' });
  }
});

test('Apple Health is listened to until the watch is stopped', () => {
  const heard = [];
  const source = apple({ addListener: (name, listener) => { heard.push(name, listener); return { remove: () => heard.push('removed') }; } });
  const changed = () => {};
  const stop = source.watch(changed);
  assert.deepEqual(heard, ['onChange', changed]);
  stop();
  assert.equal(heard[2], 'removed');
});

// ---- Health Connect

const ALL = ['Steps', 'Distance', 'FloorsClimbed', 'ExerciseSession', 'ActiveCaloriesBurned'];
const read = (recordType) => ({ accessType: 'read', recordType });
// The library's totals, with its habit of giving 0 where nothing was written.
const totals = (recordType, value) => ({
  dataOrigins: value === undefined ? [] : ['watch'],
  ...{
    Steps: { COUNT_TOTAL: value ?? 0 },
    Distance: { DISTANCE: { inMeters: value ?? 0 } },
    FloorsClimbed: { FLOORS_CLIMBED_TOTAL: value ?? 0 },
    ExerciseSession: { EXERCISE_DURATION_TOTAL: { inSeconds: value ?? 0 } },
    ActiveCaloriesBurned: { ACTIVE_CALORIES_TOTAL: { inKilocalories: value ?? 0 } },
  }[recordType],
});

// history: what modules/bream-phone says of the older days; put: the questions it has noted.
function android({ granted = ALL, sdk = 3, on = () => 'yes', days = () => [], hours = () => [], total = () => undefined,
  history = 'yes', put = [], weighed = [] } = {}) {
  const asked = [];
  const access = (p) => (typeof p === 'string' ? read(p) : p);
  const beside = { healthHistory: async () => history, asked: (what) => put.includes(what), noteAsked: (what) => put.push(what) };
  const library = {
    SdkAvailabilityStatus: { SDK_AVAILABLE: 3 },
    getSdkStatus: async () => sdk,
    initialize: async () => true,
    getGrantedPermissions: async () => granted.map(access),
    requestPermission: async (wanted) => {
      asked.push(['permission', wanted]);
      if (on(wanted) === 'yes') granted = wanted.some((p) => p.recordType === 'Weight') ? [...granted, ...wanted] : ALL;
      return granted.map(access);
    },
    // Two on a page.
    readRecords: async (type, { timeRangeFilter: { startTime, endTime }, pageToken = 0 }) => {
      const found = weighed.filter((w) => w.time >= startTime && w.time < endTime);
      const to = Number(pageToken) + 2;
      return { records: found.slice(to - 2, to), pageToken: to < found.length ? String(to) : null };
    },
    insertRecords: async (records) => {
      for (const { time, weight, metadata } of records) {
        asked.push(['insert', weight, metadata]);
        weighed.push({ time, weight: { inKilograms: weight.value }, metadata: { id: `id-${weighed.length}`, dataOrigin: 'com.bream.app' } });
      }
    },
    deleteRecordsByUuids: async (type, ids) => {
      asked.push(['delete', type, ids]);
      for (const id of ids) weighed.splice(weighed.findIndex((w) => w.metadata.id === id), 1);
    },
    aggregateRecord: async (request) => { asked.push(['total', request]); return totals(request.recordType, await total(request)); },
    aggregateGroupByPeriod: async (request) => {
      asked.push(['days', request]);
      return (await days(request)).map(([startTime, value]) => ({ startTime, result: totals(request.recordType, value) }));
    },
    aggregateGroupByDuration: async (request) => {
      asked.push(['hours', request]);
      return (await hours(request)).map(([startTime, value]) => ({ startTime, result: totals(request.recordType, value) }));
    },
  };
  const app = {
    currentState: 'active', listeners: new Set(),
    addEventListener(type, listener) { this.listeners.add(listener); return { remove: () => this.listeners.delete(listener) }; },
  };
  return { source: healthConnect(library, app, beside), asked, app, put };
}
const noon = (t) => t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: new Date(2026, 8, 22, 12, 30) });

test('Health Connect is asked for all five kinds and is content with steps', async (t) => {
  quiet(t);
  const refused = android({ granted: [], on: () => 'no', history: 'none' });
  assert.equal(await refused.source.status(), 'new');
  assert.equal(refused.asked.length, 0, 'the status asks for nothing');
  assert.equal(await refused.source.connect(), 'new');
  assert.deepEqual(refused.asked[0][1].map((p) => `${p.accessType} ${p.recordType}`).sort(), [...ALL.map((kind) => `read ${kind}`), 'write ExerciseSession'].sort());

  const { source } = android({ granted: [] });
  assert.equal(await source.connect(), 'asked');
  assert.equal(await source.status(), 'asked');
  assert.equal(await android({ granted: ['Steps'] }).source.status(), 'asked');
  assert.equal(await android({ granted: ['Distance'] }).source.status(), 'new');
  const absent = android({ sdk: 1 });
  assert.equal(await absent.source.status(), 'none');
  assert.equal(await absent.source.connect(), 'none');
  assert.equal(await absent.source.since(0), null);
  const broken = android({ granted: [], on: () => { throw new Error('no window'); } });
  assert.equal(await broken.source.connect(), 'error');
});

test('Health Connect gives days of what may be read, and invents no zero', async (t) => {
  noon(t);
  const values = { Steps: 0, Distance: 4200.9, FloorsClimbed: 2.5, ExerciseSession: 1919, ActiveCaloriesBurned: 250.7 };
  const { source, asked } = android({
    // The second day has a bucket without any record in it.
    days: ({ recordType }) => [['2026-09-21T00:00', values[recordType]], ['2026-09-22T00:00', undefined]],
  });
  assert.deepEqual(await source.days('2026-09-21', '2026-09-22'), [
    { date: '2026-09-21', steps: 0, metres: 4200, floors: 2, minutes: 31, kcal: 250 },
    nothing('2026-09-22'),
  ]);
  assert.equal(asked.length, 5);
  for (const [, request] of asked) {
    assert.ok(!('dataOriginFilter' in request));
    assert.deepEqual(request.timeRangeSlicer, { period: 'DAYS', length: 1 });
    assert.deepEqual(request.timeRangeFilter, {
      operator: 'between', startTime: new Date(2026, 8, 21).toISOString(), endTime: new Date(2026, 8, 22, 12, 30).toISOString(),
    });
  }
  const steps = android({ granted: ['Steps'], days: () => [['2026-09-21T00:00', 7]] });
  assert.deepEqual(await steps.source.days('2026-09-21', '2026-09-21'), [{ ...nothing('2026-09-21'), steps: 7 }]);
  assert.deepEqual(steps.asked.map(([, request]) => request.recordType), ['Steps'], 'a kind that may not be read is not asked for');
  assert.deepEqual(await steps.source.days('2026-09-23', '2026-09-23'), [nothing('2026-09-23')], 'tomorrow is not asked for');
  assert.equal(steps.asked.length, 1);
});

test('Health Connect refuses nonsense and lets its errors through', async (t) => {
  noon(t);
  for (const bad of [-1, NaN, 1.5]) {
    await assert.rejects(android({ total: () => bad }).source.since(0), /Invalid Health Connect steps/, String(bad));
    await assert.rejects(android({ days: () => [['2026-09-22T00:00', bad]] }).source.days('2026-09-22', '2026-09-22'), /Invalid Health Connect/);
  }
  await assert.rejects(android({ days: () => [['2026-09-19T00:00', 5]] }).source.days('2026-09-22', '2026-09-22'), /Invalid Health Connect day/);
  const dark = android({ total: locked, days: locked, hours: locked });
  const moment = new Date(2026, 8, 22).getTime();
  for (const work of [dark.source.since(moment), dark.source.days('2026-09-22', '2026-09-22'), dark.source.hours('2026-09-22'), dark.source.begins()]) {
    await assert.rejects(work, /Health is locked/);
  }
});

test('Health Connect counts from exactly the moment, by hours of the clock, and says where it begins', async (t) => {
  noon(t);
  const moment = new Date(2026, 8, 20, 7, 12, 5).getTime();
  const counted = android({ total: () => 18500 });
  assert.equal(await counted.source.since(moment), 18500);
  assert.deepEqual(counted.asked, [['total', { recordType: 'Steps', timeRangeFilter: {
    operator: 'between', startTime: new Date(moment).toISOString(), endTime: new Date().toISOString(),
  } }]]);
  assert.equal(await android().source.since(moment), null, 'no record is not 0');
  assert.equal(await android({ total: () => 0 }).source.since(moment), 0);
  assert.equal(await android({ granted: [] }).source.since(moment), null);

  // 25 October 2026 in Paris: two hours of the clock are called 2.
  const at = (text) => new Date(text).toISOString();
  const autumn = android({ hours: () => [[at('2026-10-25T00:00:00Z'), 10], [at('2026-10-25T01:00:00Z'), 20], [at('2026-10-25T08:00:00Z'), 30], [at('2026-10-25T09:00:00Z')]] });
  t.mock.timers.setTime(new Date(2026, 9, 26).getTime());
  const hours = await autumn.source.hours('2026-10-25');
  assert.deepEqual(hours.map((steps, hour) => [hour, steps]).filter(([, steps]) => steps !== null), [[2, 30], [9, 30]]);

  assert.equal(await android({ days: () => [['2026-03-02T00:00', 4], ['2026-03-01T00:00', undefined], ['2026-05-01T00:00', 9]] }).source.begins(), '2026-03-02');
  assert.equal(await android().source.begins(), null);
});

test('a stretch that Health Connect refuses as too old is read from the first day it allows', async (t) => {
  noon(t);
  const horizon = new Date(2026, 7, 10).getTime(); // 30 days before the first grant
  const guard = ({ timeRangeFilter }) => {
    if (Date.parse(timeRangeFilter.startTime) < horizon) throw new Error('SecurityException');
  };
  const { source } = android({
    granted: ['Steps'],
    days: (request) => { guard(request); return [['2026-08-10T00:00', 100], ['2026-09-22T00:00', 200]]; },
    total: (request) => { guard(request); return 300; },
    hours: (request) => { guard(request); return []; },
  });
  const days = await source.days('2026-07-01', '2026-09-22');
  assert.equal(days.length, 84);
  assert.deepEqual(days.filter((day) => day.steps !== null).map((day) => day.date), ['2026-08-10', '2026-09-22']);
  assert.equal(await source.begins(), '2026-08-10');
  assert.equal(await source.since(new Date(2026, 0, 1).getTime()), 300);
  assert.deepEqual(await source.hours('2026-07-01'), Array(24).fill(null));
});

test('Health Connect has no observer: it looks when the app comes to the front and twice a minute', (t) => {
  noon(t);
  const { source, app } = android();
  let changes = 0;
  const stop = source.watch(() => { changes += 1; });
  for (const listener of app.listeners) { listener('background'); listener('active'); }
  assert.equal(changes, 1);
  t.mock.timers.tick(29_999);
  assert.equal(changes, 1);
  t.mock.timers.tick(1);
  assert.equal(changes, 2);
  app.currentState = 'background';
  t.mock.timers.tick(60_000);
  assert.equal(changes, 2, 'nothing is read behind');
  app.currentState = 'active';
  stop();
  t.mock.timers.tick(60_000);
  assert.equal(changes, 2);
  assert.equal(app.listeners.size, 0);
});

const names = (wanted) => wanted.map((p) => `${p.accessType} ${p.recordType}`).sort();

test('the older days are asked for with the rest where Health Connect has that question', async (t) => {
  quiet(t);
  const has = android({ granted: [], history: 'no' });
  assert.equal(await has.source.connect(), 'asked');
  assert.deepEqual(names(has.asked[0][1]), [...ALL.map((kind) => `read ${kind}`), 'read ReadHealthDataHistory', 'write ExerciseSession'].sort());
  assert.deepEqual(has.put, ['history']);
  const hasNot = android({ granted: [], history: 'none' });
  await hasNot.source.connect();
  assert.deepEqual(names(hasNot.asked[0][1]), [...ALL.map((kind) => `read ${kind}`), 'write ExerciseSession'].sort());
  assert.deepEqual(hasNot.put, []);

  // One who linked before was never asked; a no is not asked again.
  assert.equal(await android({ history: 'no' }).source.missing(), true);
  assert.equal(await android({ history: 'no', put: ['history'] }).source.missing(), false);
  assert.equal(await android({ history: 'yes' }).source.missing(), false);
  assert.equal(await android({ history: 'none' }).source.missing(), false);
});

test('without the older days the first day that can be read is cut, and is not shown', async (t) => {
  noon(t);
  // 30 days before the first yes: Android says nothing and leaves out what is older.
  const found = [['2026-08-10T00:00', 100], ['2026-08-11T00:00', 5000], ['2026-09-22T00:00', 200]];
  const dates = (days) => days.filter((day) => day.steps !== null).map((day) => day.date);
  const days = ({ timeRangeFilter }) => found.filter(([at]) => new Date(at) >= new Date(timeRangeFilter.startTime));
  const hours = () => [[new Date(2026, 7, 10, 15).toISOString(), 100]];

  const without = android({ history: 'no', days, hours });
  assert.deepEqual(dates(await without.source.days('2026-07-01', '2026-09-22')), ['2026-08-11', '2026-09-22']);
  assert.equal(await without.source.begins(), '2026-08-11');
  assert.deepEqual(await without.source.hours('2026-08-10'), Array(24).fill(null));

  const allowed = android({ history: 'yes', days, hours });
  assert.deepEqual(dates(await allowed.source.days('2026-07-01', '2026-09-22')), ['2026-08-10', '2026-08-11', '2026-09-22']);
  assert.equal(await allowed.source.begins(), '2026-08-10');
  assert.equal((await allowed.source.hours('2026-08-10'))[15], 100);

  // Something can be read before it: it is not the first. A record younger than 30 days cannot be cut.
  const inside = android({ history: 'no', days: () => [['2026-08-19T00:00', 7]], total: () => 9000 });
  assert.deepEqual(dates(await inside.source.days('2026-08-19', '2026-09-22')), ['2026-08-19']);
  const young = android({ history: 'no', days: () => [['2026-09-01T00:00', 7]] });
  assert.equal(await young.source.begins(), '2026-09-01');
  // A Health Connect that refuses what is too old begins with a whole day by itself (the test above).
  const refuses = android({ history: 'no', days: () => [['2026-08-10T00:00', 7]], total: () => { throw new Error('SecurityException'); } });
  assert.deepEqual(dates(await refuses.source.days('2026-08-10', '2026-09-22')), ['2026-08-10']);
});

test('the weight is asked once, and kept in Health Connect only when it may be written and read', async (t) => {
  quiet(t);
  noon(t);
  const no = android({ on: () => 'no' });
  assert.deepEqual(await Promise.all([no.source.askWeight(), no.source.askWeight()]), [false, false]);
  assert.equal(await no.source.askWeight(), false);
  assert.deepEqual(no.asked.filter(([what]) => what === 'permission').map(([, wanted]) => names(wanted)), [['read Weight', 'write Weight']], 'one question');
  assert.equal(await no.source.addWeight(80), false);
  assert.deepEqual(await no.source.weights(), []);
  assert.equal(await no.source.removeWeight(1), false);

  const writes = android({ granted: [{ accessType: 'write', recordType: 'Weight' }], put: ['weight'] });
  assert.equal(await writes.source.addWeight(80), false, 'it would be gone from the list');

  const yes = android();
  assert.equal(await yes.source.askWeight(), true);
  assert.equal(await yes.source.addWeight(0), false);
  assert.equal(await yes.source.addWeight(80.4), true);
  assert.deepEqual(yes.asked.at(-1), ['insert', { value: 80.4, unit: 'kilograms' }, { recordingMethod: 3 }]);
  assert.deepEqual(await yes.source.weights(), [{ at: Date.now(), kg: 80.4 }]);
});

test('weighings come from all pages, the oldest first, and only Bream’s own are taken away', async (t) => {
  noon(t);
  const weighing = (day, kg, dataOrigin) => ({ time: new Date(2026, 8, day, 8).toISOString(), weight: { inKilograms: kg }, metadata: { id: `w${day}`, dataOrigin } });
  const weighed = [weighing(3, 82, 'a.scale'), weighing(1, 83, 'com.bream.app'), weighing(2, 82.5, 'com.bream.app')];
  const kept = ['read', 'write'].map((accessType) => ({ accessType, recordType: 'Weight' }));
  const { source, asked } = android({ granted: kept, weighed });
  assert.deepEqual((await source.weights()).map(({ kg }) => kg), [83, 82.5, 82]);
  assert.equal(await source.removeWeight(new Date(2026, 8, 3, 8).getTime()), false, 'the scale wrote it');
  assert.equal(await source.removeWeight(new Date(2026, 8, 2, 8).getTime()), true);
  assert.deepEqual(asked.filter(([what]) => what === 'delete'), [['delete', 'Weight', ['w2']]]);
  assert.equal((await source.weights()).length, 2);
});
