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

const { answerIsland } = require('../src/game/answerIsland.ts');
const { healthKit } = require('../src/health/healthKit.ts');
// Outside a phone and a browser this is the source of the app.
const { source: nowhere } = require('../src/health/here.ts');

const moment = new Date(2026, 11, 25).getTime();
const reading = (steps) => [{ date: '2026-12-25', steps, metres: null, floors: null, minutes: null, kcal: null }];
const STATUSES = ['new', 'asked', 'none', 'error'];
const noon = (t) => t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 25, 12, 0) });
// A Health that notes what it was asked. A part that is not given must not be asked.
const healthOf = (parts = {}) => {
  const asked = [];
  const health = { example: false };
  for (const name of ['status', 'connect', 'since', 'days', 'hours', 'begins', 'watch']) {
    health[name] = async (...args) => {
      asked.push([name, ...args]);
      if (!parts[name]) throw new Error(`${name} was not to be asked`);
      return parts[name]();
    };
  }
  return { health, asked };
};
const fails = () => { throw new Error('the phone is locked'); };

test('the page learns whether Health can be asked, without asking for permission', async () => {
  for (const status of STATUSES) {
    const { health, asked } = healthOf({ status: () => status });
    assert.deepEqual(await answerIsland({ type: 'health' }, health), { type: 'health', status }, status);
    assert.deepEqual(asked, [['status']]);
  }
});

test('connecting asks Health once and tells the page what came of it', async () => {
  for (const status of STATUSES) {
    const { health, asked } = healthOf({ connect: () => status });
    assert.deepEqual(await answerIsland({ type: 'connect' }, health), { type: 'health', status }, status);
    assert.deepEqual(asked, [['connect']]);
  }
});

test('the steps since a moment come with the steps of today', async (t) => {
  noon(t);
  const { health, asked } = healthOf({ since: () => 18500, days: () => reading(6240) });
  assert.deepEqual(await answerIsland({ type: 'steps', since: moment }, health), { type: 'steps', since: moment, total: 18500, today: 6240 });
  assert.deepEqual(asked, [['since', moment], ['days', '2026-12-25', '2026-12-25']]);
});

test('the day that was read for the island is handed on, whole; after a failure none is', async (t) => {
  noon(t);
  const learnt = [];
  const { health } = healthOf({ since: () => 18500, days: () => reading(6240) });
  const learn = (day) => { learnt.push(day); return { ...day, steps: 6300 }; };
  assert.equal((await answerIsland({ type: 'steps', since: moment }, health, learn)).today, 6300); // the number that the screens show
  await answerIsland({ type: 'steps', since: moment }, healthOf({ since: fails, days: () => reading(7000) }).health, learn);
  assert.deepEqual(learnt, reading(6240));
});

test('steps that cannot be seen are null, never 0, and a seen 0 stays 0', async () => {
  for (const [total, today] of [[null, null], [null, 12], [900, null], [0, 0]]) {
    const { health } = healthOf({ since: () => total, days: () => reading(today) });
    assert.deepEqual(await answerIsland({ type: 'steps', since: moment }, health), { type: 'steps', since: moment, total, today });
  }
});

test('a failing Health is told as a failure, without any number', async () => {
  for (const parts of [
    { since: fails, days: () => reading(6240) },
    { since: () => 18500, days: fails },
    { since: fails, days: fails },
  ]) {
    const { health } = healthOf(parts);
    assert.deepEqual(await answerIsland({ type: 'steps', since: moment }, health), { type: 'steps', since: moment, failed: true });
  }
});

test('a question this app does not know gets no answer and leaves Health alone', async () => {
  const { health, asked } = healthOf();
  assert.equal(await answerIsland({ type: 'weather' }, health), null);
  assert.deepEqual(asked, []);
});

test('Apple Health counts from exactly the moment it is given', async () => {
  const moments = [];
  let steps = 18500;
  const source = healthKit({ getStepsSince: async (from) => { moments.push(from); return { steps }; } });
  for (const from of [moment, 0, moment + 1]) assert.equal(await source.since(from), 18500);
  assert.deepEqual(moments, [moment, 0, moment + 1]);
  for (steps of [0, null]) assert.equal(await source.since(moment), steps);
});

test('a total since a moment that cannot be a number of steps is refused', async () => {
  let steps;
  const source = healthKit({ getStepsSince: async () => ({ steps }) });
  for (steps of [-1, NaN, 1.5]) await assert.rejects(source.since(moment), /Invalid Apple Health/, String(steps));
});

test('without the native module there are no steps since any moment', async () => {
  assert.equal(await healthKit(null).since(moment), null);
});

test('without any Health the island hears that there is none, and no number', async () => {
  assert.deepEqual(await answerIsland({ type: 'health' }, nowhere), { type: 'health', status: 'none' });
  assert.deepEqual(await answerIsland({ type: 'connect' }, nowhere), { type: 'health', status: 'none' });
  assert.deepEqual(await answerIsland({ type: 'steps', since: moment }, nowhere), { type: 'steps', since: moment, total: null, today: null });
});
