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

const { inMoment, lineOf, offerOn, partOf } = require('../src/rules/today.ts');

const at = (hour, minute = 0, day = 26) => new Date(2026, 11, day, hour, minute);
const reminder = (hour, minute = 0, on = true) => ({ on, hour, minute });

test('one’s moment goes from half an hour before the reminder to two and a half hours after it', () => {
  const six = reminder(18);
  for (const [now, is] of [[at(17, 29), false], [at(17, 30), true], [at(18), true], [at(20, 30), true], [at(20, 31), false], [at(6), false]]) {
    assert.equal(inMoment(six, now), is, `${now.getHours()}:${now.getMinutes()}`);
  }
  assert.equal(inMoment(reminder(18, 0, false), at(18)), false);
});

test('one’s moment goes over midnight, both ways', () => {
  const late = reminder(22, 30);
  for (const [now, is] of [[at(21, 59), false], [at(22), true], [at(23, 59), true], [at(0, 0, 27), true], [at(1, 0, 27), true], [at(1, 1, 27), false]]) {
    assert.equal(inMoment(late, now), is, `${now.getHours()}:${now.getMinutes()}`);
  }
  const early = reminder(0, 10);
  assert.deepEqual([at(23, 39), at(23, 40), at(2, 40, 27), at(2, 41, 27)].map((now) => inMoment(early, now)), [false, true, true, false]);
});

test('a time of the day has a name, and the four of the first start keep theirs', () => {
  assert.deepEqual([[8, 0], [12, 30], [18, 0], [20, 0]].map(([hour, minute]) => partOf({ hour, minute })), ['morning', 'noon', 'work', 'evening']);
  assert.deepEqual([[6, 0], [10, 30], [11, 0], [14, 30], [16, 30], [17, 0], [19, 0], [19, 30], [22, 0], [2, 0]].map(([hour, minute]) => partOf({ hour, minute })),
    ['morning', 'morning', 'noon', 'afternoon', 'afternoon', 'work', 'work', 'evening', 'evening', 'evening']);
});

const plan = (more) => ({ level: 1, week: 2, done: [{}, {}], over: false, last: '2026-12-24', ...more });
const line = (more) => lineOf({ plan: null, reminder: reminder(18), now: at(9), walked: false, reached: false, ...more });

test('under the button: the walk of the plan that waits, said otherwise in one’s moment', () => {
  assert.deepEqual(line({ plan: plan() }), { kind: 'due', week: 3, nth: 3, mine: false });
  assert.deepEqual(line({ plan: plan(), now: at(18) }), { kind: 'due', week: 3, nth: 3, mine: true });
  assert.deepEqual(line({ plan: plan({ week: 0, done: [], last: null }) }), { kind: 'due', week: 1, nth: 1, mine: false });
  // The goal and another walk change nothing about it.
  assert.equal(line({ plan: plan(), walked: true, reached: true }).kind, 'due');
});

test('under the button: the walk of today is done, also when it was the third', () => {
  assert.deepEqual(line({ plan: plan({ last: '2026-12-26' }), now: at(18) }), { kind: 'done', done: 2 });
  assert.deepEqual(line({ plan: plan({ week: 3, done: [], last: '2026-12-26' }) }), { kind: 'done', done: 3 });
  assert.deepEqual(line({ plan: plan({ week: 7, done: [], over: true, last: '2026-12-26' }) }), { kind: 'done', done: 3 });
});

test('under the button: without a plan a word in one’s moment, while there is neither a walk nor the goal', () => {
  assert.deepEqual(line({ now: at(18) }), { kind: 'moment', part: 'work' });
  assert.equal(line({ now: at(18), walked: true }), null);
  assert.equal(line({ now: at(18), reached: true }), null);
  assert.equal(line({ now: at(9) }), null);
  assert.equal(line({ now: at(18), reminder: reminder(18, 0, false) }), null);
});

test('under the button: nothing once the eight weeks are over, on the days after', () => {
  assert.equal(line({ plan: plan({ over: true, done: [] }), now: at(18) }), null);
});

const save = (more) => ({ plan: null, seen: {}, why: [], first: '2026-12-01', reminder: reminder(18, 0, false), ...more });
const offer = (more, can = {}, today = '2026-12-26') => offerOn(save(more), today, { goal: false, walks: true, reminds: true, ...can });

test('one offer at a time: the goal, then the plan, then the question for one’s moment', () => {
  assert.equal(offer({}, { goal: true }), 'goal');
  assert.equal(offer({}), 'plan');
  assert.equal(offer({ seen: { plan: '2026-12-20' } }), 'moment');
  assert.equal(offer({ plan: {} }), 'moment');
  assert.equal(offer({ plan: {}, seen: { moment: '2026-12-20' } }), null);
  assert.equal(offer({ plan: {}, reminder: reminder(8) }), null);
  assert.equal(offer({ plan: {} }, { reminds: false }), null);
  // Where no walk can be recorded there is no plan to offer.
  assert.equal(offer({}, { walks: false }), 'moment');
});

test('the question for one’s moment comes from the third day on', () => {
  const on = (today) => offer({ seen: { plan: today }, first: '2026-12-24' }, {}, today);
  assert.deepEqual(['2026-12-24', '2026-12-25', '2026-12-26', '2027-01-09'].map(on), [null, null, 'moment', 'moment']);
});
