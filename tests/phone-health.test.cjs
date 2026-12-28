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

// source.missing(): there are kinds that Bream reads and never asked for.
const { healthKit } = require('../src/health/healthKit.ts');
const { healthConnect } = require('../src/health/healthConnect.ts');
const { source: none } = require('../src/health/here.ts');
const { source: browser } = require('../src/health/here.web.ts');

const apple = (steps, kinds, parts = {}) => healthKit({
  isAvailable: async () => true,
  getAuthorizationStatus: async () => steps,
  getKindsStatus: async () => kinds,
  ...parts,
});
const fails = async () => { throw new Error('no'); };

test('Apple Health: steps were asked for and another kind never was', async (t) => {
  t.mock.method(console, 'warn', () => {});
  assert.equal(await apple('unnecessary', 'should-request').missing(), true);
  assert.equal(await apple('unnecessary', 'unnecessary').missing(), false, 'all were asked');
  assert.equal(await apple('should-request', 'should-request').missing(), false, 'never linked: « Relier » is the offer');
  assert.equal(await apple('unknown', 'should-request').missing(), false);
  assert.equal(await apple('unnecessary', 'unknown').missing(), false);
  assert.equal(await apple('unavailable', 'unavailable').missing(), false);
  assert.equal(await apple('unnecessary', 'should-request', { isAvailable: async () => false }).missing(), false);
  assert.equal(await apple('unnecessary', 'should-request', { getAuthorizationStatus: fails }).missing(), false);
  assert.equal(await apple('unnecessary', 'should-request', { getKindsStatus: fails }).missing(), false);
  assert.equal(await healthKit(null).missing(), false);
  assert.equal(await none.missing(), false);
});

test('Health Connect: steps and nothing else is allowed', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const android = (granted, parts = {}) => healthConnect({
    SdkAvailabilityStatus: { SDK_AVAILABLE: 3 },
    getSdkStatus: async () => 3,
    initialize: async () => true,
    getGrantedPermissions: async () => granted.map((recordType) => ({ accessType: 'read', recordType })),
    ...parts,
  }, {});
  assert.equal(await android(['Steps']).missing(), true);
  assert.equal(await android(['Steps', 'Distance']).missing(), false, 'who refused some is not asked again');
  assert.equal(await android(['Steps', 'Distance', 'FloorsClimbed', 'ExerciseSession', 'ActiveCaloriesBurned']).missing(), false);
  assert.equal(await android([]).missing(), false);
  assert.equal(await android(['Distance']).missing(), false);
  assert.equal(await android(['Steps'], { getSdkStatus: async () => 1 }).missing(), false);
  assert.equal(await android(['Steps'], { getGrantedPermissions: fails }).missing(), false);
});

test('the browser\'s example has every kind', async () => {
  assert.equal(await browser.missing(), false);
  await browser.connect();
  assert.equal(await browser.missing(), false);
});

test('Apple Health: the weight has a question of its own, is read and is written', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const calls = [];
  const two = [{ at: 1000, kg: 82.4 }, { at: 2000, kg: 81.9 }];
  const source = apple('unnecessary', 'unnecessary', {
    requestAuthorization: async () => { calls.push('all'); },
    requestWeightAuthorization: async () => { calls.push('weight'); },
    getWeights: async () => two,
    saveWeight: async (kg) => { calls.push(kg); return true; },
  });
  await source.connect();
  assert.deepEqual(calls, ['all'], 'linking Health does not ask for the weight');
  assert.equal(await source.askWeight(), true);
  assert.deepEqual(await source.weights(), two);
  assert.equal(await source.addWeight(81.5), true);
  for (const wrong of [0, -3, NaN, Infinity]) assert.equal(await source.addWeight(wrong), false);
  assert.deepEqual(calls, ['all', 'weight', 81.5], 'what is no weight is not written');
});

test('Apple Health: a weight that fails or is nonsense', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const refused = apple('unnecessary', 'unnecessary', { saveWeight: async () => false, requestWeightAuthorization: fails });
  assert.equal(await refused.addWeight(80), false);
  assert.equal(await refused.askWeight(), false);
  assert.equal(await apple('unnecessary', 'unnecessary', { saveWeight: fails }).addWeight(80), false);
  for (const bad of [null, [{ at: 1, kg: 0 }], [{ at: 1 }], [{ kg: 80 }]]) {
    await assert.rejects(apple('unnecessary', 'unnecessary', { getWeights: async () => bad }).weights(), /weights/);
  }
  for (const source of [healthKit(null), none]) {
    assert.equal(await source.askWeight(), false);
    assert.deepEqual(await source.weights(), []);
    assert.equal(await source.addWeight(80), false);
  }
});

test('the browser\'s example has two years of weighings and keeps what is typed', async () => {
  assert.equal(await browser.askWeight(), true);
  const made = await browser.weights();
  assert.equal(made.length, 104);
  assert.ok(made.every((w, i) => w.kg > 70 && w.kg < 90 && (!i || w.at > made[i - 1].at) && w.at < Date.now()));
  assert.equal(await browser.addWeight(-1), false);
  assert.equal(await browser.addWeight(77.7), true);
  const after = await browser.weights();
  assert.equal(after.length, 105);
  assert.equal(after[104].kg, 77.7);
});

test('a weighing is taken away by its moment, where Health lets it be', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const calls = [];
  const source = apple('unnecessary', 'unnecessary', { removeWeight: async (at) => { calls.push(at); return at === 1000; } });
  assert.equal(await source.removeWeight(1000), true);
  assert.equal(await source.removeWeight(2000), false, 'another app wrote it');
  assert.deepEqual(calls, [1000, 2000]);
  assert.equal(await apple('unnecessary', 'unnecessary', { removeWeight: fails }).removeWeight(1000), false);
  assert.equal(await apple('unnecessary', 'unnecessary').removeWeight(1000), false, 'an older build has no such call');
  assert.equal(await none.removeWeight(1000), false);
  assert.equal(await healthConnect({}, {}).removeWeight(1000), false);
});

test('the browser’s example takes away what was typed, not what stands for a scale’s', async () => {
  const before = await browser.weights();
  await new Promise((later) => setTimeout(later, 3)); // two in the same millisecond would have the same name
  assert.equal(await browser.addWeight(76.5), true);
  const typed = (await browser.weights()).at(-1);
  assert.equal(await browser.removeWeight(before[0].at), false);
  assert.equal(await browser.removeWeight(typed.at), true);
  assert.equal(await browser.removeWeight(typed.at), false);
  assert.deepEqual(await browser.weights(), before);
});
