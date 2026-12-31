// Health Connect answers an app 1000 times in a quarter of an hour and 5000 times a day: src/health/sparing.ts.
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

const { sparing } = require('../src/health/sparing.ts');
const { withWalks } = require('../src/walk/counted.ts');
const { answerIsland } = require('../src/game/answerIsland.ts');
const { daysFrom } = require('../src/rules/day.ts');

const TODAY = '2026-12-26';
const NOW = new Date(2026, 11, 26, 14, 0).getTime();
const S = 1000;
const settled = async () => { for (let i = 0; i < 20; i += 1) await null; };

// Health with a number of steps that the test changes. It counts its readings as Health Connect does: a stretch of days is one for each kind.
function world(t) {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const it = { steps: 5000, readings: 0, refuses: false, lost: false, front: null };
  const answer = async (readings, value) => {
    it.readings += readings;
    if (it.lost) await new Promise(() => {});
    if (it.refuses) throw new Error('API call quota exceeded');
    return value();
  };
  it.source = sparing({
    since: () => answer(1, () => it.steps),
    days: (from, to) => answer(5, () => daysFrom(from, to).map((date) => ({ date, steps: date === TODAY ? it.steps : 4000, metres: null, floors: null, minutes: null, kcal: null }))),
    hours: () => answer(1, () => [it.steps]),
    begins: () => answer(1, () => '2026-01-01'),
    connect: async () => 'asked',
    watch: () => () => {},
  }, { addEventListener: (_, listener) => { it.front = () => listener('active'); } });
  it.at = (seconds) => t.mock.timers.setTime(NOW + seconds * S);
  it.today = async () => (await it.source.days(TODAY, TODAY))[0].steps;
  return it;
}

test('while no step comes one number is asked for, four times a minute at most, and every five minutes the rest', async (t) => {
  const it = world(t);
  const all = async () => [await it.source.since(1), await it.today(), (await it.source.hours(TODAY))[0], await it.source.begins()];
  assert.deepEqual(await all(), [5000, 5000, 5000, '2026-01-01']);
  await all();
  assert.equal(it.readings, 9); // one of them for the comparison
  for (let second = 1; second < 300; second += 1) { it.at(second); await all(); }
  assert.equal(it.readings, 9 + 18); // from half a minute to five, every 15 seconds
  it.at(300);
  await all();
  assert.equal(it.readings, 9 + 18 + 9);
});

test('a new step is seen after half a minute at most, and all numbers with it', async (t) => {
  const it = world(t);
  assert.deepEqual([await it.source.since(1), await it.today()], [5000, 5000]);
  it.steps = 5100;
  it.at(29);
  assert.deepEqual([await it.source.since(1), await it.today()], [5000, 5000], 'none of them runs ahead of the other');
  it.at(30);
  assert.deepEqual([await it.source.since(1), await it.today()], [5100, 5100]);
});

test('who comes back to the app, or has just allowed it, sees what is there now; so does a new day', async (t) => {
  const it = world(t);
  await it.today();
  it.steps = 5100;
  it.front();
  assert.equal(await it.today(), 5100);
  it.steps = 5200;
  await it.source.connect();
  assert.equal(await it.today(), 5200);
  const before = it.readings;
  t.mock.timers.setTime(new Date(2026, 11, 27, 0, 0, 1).getTime());
  await it.source.days('2026-12-27', '2026-12-27');
  assert.equal(it.readings, before + 6);
});

test('a refusal is not kept, and does not take away what is known', async (t) => {
  const it = world(t);
  it.refuses = true;
  await assert.rejects(it.today());
  it.refuses = false;
  await settled();
  assert.equal(await it.today(), 5000);
  it.refuses = true;
  it.steps = 5100;
  it.at(40);
  assert.equal(await it.today(), 5000);
  it.refuses = false;
  it.at(60);
  assert.equal(await it.today(), 5100);
});

test('an answer that never comes is asked for again', async (t) => {
  const it = world(t);
  it.lost = true;
  void it.today();
  await settled();
  it.lost = false;
  it.at(15);
  assert.equal(await it.today(), 5000);
  it.lost = true;
  it.at(40);
  void it.today(); // waits for the comparison
  await settled();
  it.lost = false;
  it.at(55);
  assert.equal(await it.today(), 5000);
});

test('an hour of walking with the screen on stays far below what Health Connect allows', async (t) => {
  const it = world(t);
  const going = { phase: 'on', start: NOW, steps: 0, metres: 0, kcal: 0 };
  const aim = { steps: null, piece: null, day: TODAY, base: 5000 };
  const source = withWalks(it.source, { get: () => going, watch: () => () => {} }, { get: () => ({ walks: [], aim, late: null, gone: {} }) });
  let quarter = 0;
  let most = 0;
  for (let second = 0; second < 3600; second += 1) {
    it.at(second);
    if (second % 900 === 0) quarter = it.readings;
    going.steps = second * 2;
    if (second % 20 === 0) it.steps = 5000 + going.steps; // Health hears of them too
    if (second % 2 === 0) { // the island
      const { total, today } = await answerIsland({ type: 'steps', since: 1 }, source);
      assert.ok(total >= 5000 + going.steps - 80 && total <= 5000 + going.steps && today === total, `${second}: ${total}, ${today}`);
    }
    if (second % 15 === 0) { await source.days('2026-11-22', TODAY); await source.since(1); } // the screens
    most = Math.max(most, it.readings - quarter);
  }
  assert.ok(most < 450, `${most} in a quarter of an hour`);
  assert.ok(it.readings < 1700, `${it.readings} in an hour`);
});
