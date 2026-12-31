// A walk that goes: the browser's walker (its clock, its pauses, a page loaded anew), and the iPhone's over a false module. The clock is the tests'.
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

const page = globalThis.document = { hidden: false };
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: (key) => storage.delete(key) },
});

const { dayOf } = require('../src/rules/day.ts');
const { hourOf } = require('../src/walk/facts.ts');
const { phoneWalker } = require('../src/walk/phoneWalker.ts');

// The page loaded anew, with the example's Health beside it.
const load = () => {
  for (const file of ['../src/walk/here.web.ts', '../src/health/here.web.ts']) delete require.cache[require.resolve(file)];
  return { walker: require('../src/walk/here.web.ts').walker, health: require('../src/health/here.web.ts').source };
};
const at = (t, ...when) => {
  storage.clear();
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: new Date(...when) });
  t.after(() => storage.clear());
  return load();
};
// The walker's own time, which runs faster than the clock; second by second, so that what is done every few of them is done.
const { FAST } = require('../src/walk/here.web.ts');
const pass = (t, seconds) => { for (let i = 0; i < seconds; i += 1) t.mock.timers.tick(1000 / FAST); };

test('the time is moving time: a pause is left out, and the steps and metres with it', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 9, 0);
  assert.equal(walker.get().phase, 'none');
  await walker.begin(true);
  pass(t, 60);
  assert.deepEqual([walker.get().phase, walker.get().seconds, walker.get().steps], ['on', 60, 110]);
  await walker.pause();
  pass(t, 600);
  assert.deepEqual([walker.get().phase, walker.get().seconds, walker.get().steps], ['paused', 60, 110]);
  await walker.resume();
  pass(t, 30);
  const going = walker.get();
  assert.deepEqual([going.seconds, going.steps, going.metres], [90, 165, 165 * 0.72]);
  assert.equal(going.route.at(-1)[2] <= 90, true);
  await walker.drop();
});

test('the walk that goes tells live: paused or not, seconds, steps, metres and energy', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 9, 0);
  assert.equal(walker.get().kcal, null);
  await walker.begin(false);
  const told = () => { const g = walker.get(); return [g.phase, g.seconds, g.steps, Math.round(g.metres), g.kcal]; };
  pass(t, 600);
  assert.deepEqual(told(), ['on', 600, 1100, 792, 29]);
  await walker.pause();
  pass(t, 60);
  assert.deepEqual(told(), ['paused', 600, 1100, 792, 29]);
  assert.equal((await walker.end()).kcal, 29);
  await walker.drop();
});

test('the iPhone’s walk gets its energy from its metres and seconds, and none while nothing is measured', async () => {
  let going = { phase: 'on', steps: null, metres: 0, seconds: 0 };
  let changed;
  const native = { read: () => going, end: async () => ({ steps: 1500, metres: 1100, seconds: 900 }), addListener: (_, listener) => { changed = listener; return { remove() {} }; } };
  const walker = phoneWalker(native);
  assert.equal(walker.get().kcal, null);
  going = { phase: 'on', steps: null, metres: 1000, seconds: 714 };
  changed(); // the phone tells of each new thing
  assert.equal(walker.get().kcal, 37);
  going = { phase: 'on', steps: 40, metres: 0, seconds: 30 };
  changed();
  assert.equal(walker.get().kcal, 0);
  assert.equal((await walker.end()).kcal, 39);
});

test('the walker’s newest weighing counts; without one, or when Health refuses, 70 kg', async () => {
  const going = { phase: 'on', steps: null, metres: 1000, seconds: 714 };
  const native = { read: () => going, end: async () => going, addListener: () => ({ remove() {} }) };
  let weighed = async () => [{ at: 1, kg: 90 }, { at: 2, kg: 100 }];
  const walker = phoneWalker(native, () => weighed());
  assert.equal((await walker.end()).kcal, 54);
  assert.equal(walker.get().kcal, 54);
  weighed = async () => { throw new Error('not asked yet'); };
  assert.equal((await phoneWalker(native, () => weighed()).end()).kcal, 37);
  weighed = async () => [];
  assert.equal((await walker.end()).kcal, 37);
});

test('end gives the walk up to where it was paused, and it stays until it is dropped', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 9, 0);
  const start = Date.now();
  await walker.begin(true);
  pass(t, 120);
  const over = Date.now();
  await walker.pause();
  pass(t, 3000);
  const walk = await walker.end(); // as long as it says it took, up to the pause
  assert.deepEqual([walk.id, walk.start, walk.end, walk.seconds, walk.steps], [String(start), over - 120_000, over, 120, 220]);
  assert.equal(await walker.brisk(walk), 2);
  assert.equal(walk.metres, Math.round(220 * 0.72));
  assert.equal(walk.route.length > 2, true);
  assert.deepEqual(await walker.end(), walk); // asked again, the same
  assert.equal(walker.get().phase, 'paused');
  await walker.drop();
  assert.equal(walker.get().phase, 'none');
  await assert.rejects(walker.end());
  assert.equal(await walker.save(walk), false); // a browser has no Health
});

test('its steps come into the example’s day, each once', async (t) => {
  const { walker, health } = at(t, 2026, 11, 26, 3, 0); // nobody else walks at this hour
  const before = (await health.days('2026-12-26', '2026-12-26'))[0].steps ?? 0;
  await walker.begin(false);
  pass(t, 63);
  await walker.pause();
  pass(t, 5);
  await walker.drop();
  pass(t, 60);
  assert.equal((await health.days('2026-12-26', '2026-12-26'))[0].steps - before, Math.floor((63 * 110) / 60));
});

test('over midnight the walk goes on as one, and keeps the name of the hour it began', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 23, 59, 30);
  await walker.begin(false);
  pass(t, 1200);
  await walker.pause();
  const walk = await walker.end();
  assert.equal(walk.seconds, 1200);
  assert.deepEqual([dayOf(new Date(walk.start)), dayOf(new Date(walk.end))], ['2026-12-26', '2026-12-27']);
  assert.equal(hourOf(walk.start), 'evening');
  await walker.drop();
});

test('a clock that changes: the night it goes back an hour counts as it was walked, a clock set back takes nothing away', async (t) => {
  const { walker } = at(t, 2026, 9, 25, 2, 58); // in Paris the clocks go from 3 back to 2 in this night
  await walker.begin(false);
  pass(t, 5400);
  assert.equal(walker.get().seconds, 5400);
  const kept = JSON.parse(storage.get('bream-example-going'));
  assert.equal(kept.moving, 5400); // banked as it goes
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: new Date(2026, 9, 24, 12, 0) }); // set back by hand
  const again = load().walker;
  assert.equal(again.get().seconds, 5400);
  pass(t, 60);
  assert.equal(again.get().seconds > 5400 && again.get().seconds <= 5460, true);
  await again.drop();
});

test('a page that was closed: the walk is there at the next start, but nobody walked meanwhile', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 9, 0);
  await walker.begin(true);
  pass(t, 40);
  t.mock.timers.setTime(Date.now() + 3 * 3_600_000); // for three hours: no timer runs
  const again = load().walker;
  const seconds = 40 + 3 * FAST; // the longest there can be between two beats
  assert.deepEqual([again.get().phase, again.get().seconds, again.get().steps, again.get().place], ['on', seconds, Math.floor((seconds * 110) / 60), 'yes']);
  await again.pause();
  const third = load().walker;
  assert.deepEqual([third.get().phase, third.get().seconds], ['paused', seconds]);
  await third.drop();
  assert.equal(load().walker.get().phase, 'none');
});

test('it walks only while it is looked at, and stands still after two hours', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 9, 0);
  await walker.begin(false);
  pass(t, 100);
  page.hidden = true;
  pass(t, 6000);
  page.hidden = false;
  assert.equal(walker.get().seconds, 100);
  pass(t, 3 * 3600);
  assert.deepEqual([walker.get().phase, walker.get().seconds], ['paused', 2 * 3600]);
  await walker.drop();
});

test('without the place there is no way, and all else; a broken note of a walk is no walk', async (t) => {
  const { walker } = at(t, 2026, 11, 26, 9, 0);
  await walker.begin(false);
  pass(t, 100);
  assert.deepEqual([walker.get().route, walker.get().place, walker.get().steps], [[], 'no', 183]);
  await walker.drop();
  storage.set('bream-example-going', '{"start":');
  assert.equal(load().walker.get().phase, 'none');
});

test('where there is no module no walk can be recorded', async () => {
  const walker = phoneWalker(null);
  assert.deepEqual([walker.can, walker.get().phase, await walker.save({})], [false, 'none', false]);
  await assert.rejects(walker.end());
});

test('the iPhone’s walker tells after what it was asked, and a Health that refuses is only « not saved »', async (t) => {
  t.mock.method(console, 'warn', () => {});
  let phase = 'none';
  let heard;
  const native = {
    read: () => ({ phase }), begin: async () => { phase = 'on'; }, save: async () => { throw new Error('locked'); },
    addListener: (event, listener) => { heard = listener; return { remove() {} }; },
  };
  const walker = phoneWalker(native);
  let told = 0;
  const stop = walker.watch(() => { told += 1; });
  await walker.begin(true);
  heard();
  assert.deepEqual([walker.can, walker.get().phase, told], [true, 'on', 2]);
  stop();
  heard();
  assert.equal(told, 2);
  assert.equal(await walker.save({}), false);
});
