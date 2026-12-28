// What the app says to somebody who opens it or comes back to it (src/game/arrivalStore.ts).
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

const { createArrival } = require('../src/game/arrivalStore.ts');
const { fresh } = require('../src/keep/save.ts');

const at = (day, hour = 9, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const calm = () => new Promise((done) => { setImmediate(done); });

// A phone on the 26th at nine. Its island had counted 4 000 steps when the app was last open; Health knows `total` since the book began.
function phone({ opened = '2026-12-25', hello = '2026-12-01', counted = 4000, total = 4000, linked = true } = {}) {
  const it = { now: at(26), total, asked: [] };
  let save = { ...fresh('2026-12-01'), hello, opened };
  let book = linked ? { since: at(1, 0), counted } : null;
  const savers = [];
  let app;
  const arrival = createArrival({
    keep: {
      get: () => save,
      set: (change) => { save = { ...save, ...change }; savers.forEach((one) => one()); },
      subscribe: (one) => { savers.push(one); },
    },
    book: () => book,
    since: async (moment) => { it.asked.push(moment); if (it.total === 'locked') throw new Error('locked'); return it.total; },
    app: { addEventListener: (_, listener) => { app = listener; } },
    now: () => it.now,
  });
  return Object.assign(it, {
    arrival,
    get: () => arrival.get(),
    opened: () => save.opened,
    count(n) { book = { ...book, counted: n }; }, // the page has taken them in
    async say(...states) { states.forEach((state) => app(state)); await calm(); },
    erase() { save = fresh('2026-12-26'); savers.forEach((one) => one()); },
  });
}

test('the steps since the last look are told once', async () => {
  const it = phone({ total: 6340 });
  assert.deepEqual(it.get(), { steps: 0, back: null });
  await calm();
  assert.deepEqual(it.get(), { steps: 2340, back: null });
  assert.deepEqual(it.asked, [at(1, 0)]);
  it.arrival.told();
  assert.deepEqual(it.get(), { steps: 0, back: null });
});

test('that the island takes them in while Health is asked changes nothing', async () => {
  const it = phone({ total: 6340 });
  it.count(6340);
  await calm();
  assert.equal(it.get().steps, 2340);
});

test('a few steps are no news, and none are none', async () => {
  for (const [total, steps] of [[4049, 0], [4050, 50], [4000, 0], [3000, 0], [null, 0]]) {
    const it = phone({ total });
    await calm();
    assert.deepEqual(it.get(), { steps, back: null }, String(total));
  }
});

test('three whole days without the app is a return, two are not', async () => {
  for (const [opened, back] of [['2026-12-22', 9000], ['2026-12-23', null], ['2026-12-26', null], ['2025-12-26', 9000], [null, null]]) {
    const it = phone({ opened, total: 13000 });
    await calm();
    assert.deepEqual(it.get(), { steps: 9000, back }, String(opened));
    assert.equal(it.opened(), '2026-12-26');
  }
});

test('a return is greeted without steps too, and when Health does not answer', async () => {
  for (const change of [{ total: 4000 }, { total: 'locked' }, { linked: false }]) {
    const it = phone({ opened: '2026-12-20', ...change });
    assert.deepEqual(it.get(), { steps: 0, back: 0 }, 'from the first moment on');
    await calm();
    assert.deepEqual(it.get(), { steps: 0, back: 0 });
  }
});

test('nothing is said during the first start', async () => {
  const it = phone({ hello: null, opened: null, total: 9000 });
  await calm();
  assert.deepEqual(it.get(), { steps: 0, back: null });
  assert.equal(it.opened(), '2026-12-26');
});

test('put away and taken up again: a short look away is none, a longer one is', async () => {
  const it = phone({ opened: '2026-12-20', total: 6000 });
  await calm();
  it.count(6000);
  assert.deepEqual(it.get(), { steps: 2000, back: 2000 });

  await it.say('inactive', 'background');
  it.now += 9 * 60000;
  it.total = 6800;
  await it.say('active');
  assert.deepEqual(it.get(), { steps: 2000, back: 2000 }, 'after nine minutes all is as it was');
  it.count(6800);

  await it.say('inactive', 'background');
  it.now += 3 * 3600000;
  it.total = 8300;
  await it.say('active');
  assert.deepEqual(it.get(), { steps: 1500, back: null }, 'after three hours what came in since then, and no second welcome');
});

test('left running for days: the return is seen, and over midnight the later day counts', async () => {
  const it = phone();
  await calm();
  it.now = at(27, 0, 20);
  await it.say('background');
  assert.equal(it.opened(), '2026-12-27');
  it.now = at(30);
  it.total = 9000;
  await it.say('active');
  assert.deepEqual(it.get(), { steps: 5000, back: null });
  await it.say('background');
  it.now = at(34);
  it.total = 9000;
  await it.say('active');
  assert.deepEqual(it.get(), { steps: 5000, back: 5000 });
});

test('put away again before Health answered, it says nothing of that look', async () => {
  const it = phone({ total: 6340 });
  await it.say('background');
  assert.deepEqual(it.get(), { steps: 0, back: null });
});

test('« Tout effacer » takes the welcome away', async () => {
  const it = phone({ opened: '2026-12-20', total: 6000 });
  await calm();
  it.erase();
  assert.deepEqual(it.get(), { steps: 0, back: null });
});
