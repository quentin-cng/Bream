// The news of a walk that is over: which is the best, and which stands under it.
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

const { news } = require('../src/rules/news.ts');

const walk = (metres, more = {}) => ({ metres, seconds: metres, steps: Math.round(metres / 0.7), ...more });
// A walk that says nothing: not the first, not the longest, nothing painted, no goal, no plan, no number chosen.
const plain = { walk: walk(700), others: [walk(900)], plan: null, drawing: null, moved: false, reserve: 0, aim: null, goal: 9000, today: 4000 };
const of = (more) => news({ ...plain, ...more });
const aim = (more) => ({ steps: null, piece: null, base: 3000, ...more });
const half = { whole: false, missing: 3000 };
const whole = { whole: true, missing: 0 };

test('each news holds only when its own thing happened', () => {
  assert.equal(of({ plan: { nth: 3, over: true } }).head, 'over');
  assert.equal(of({ plan: { nth: 3, over: false } }).head, 'week');
  assert.equal(of({ drawing: whole }).head, 'painted');
  assert.equal(of({ others: [] }).head, 'first');
  assert.equal(of({ aim: aim(), today: 9000 }).head, 'goal');
  assert.equal(of({ plan: { nth: 2, over: false } }).head, 'plan');
  assert.equal(of({ aim: aim({ steps: 1000 }) }).head, 'aim');
  assert.equal(of({ walk: walk(1000), others: [walk(900), walk(800), walk(999)] }).head, 'longest');
  assert.equal(of({ drawing: half }).head, 'colour');
  assert.equal(of({ reserve: 2345 }).head, 'kept');
  assert.equal(of({ walk: walk(700, { steps: null }) }).head, 'time');
  assert.equal(of({}).head, 'time'); // nothing at all: the time is always true
});

test('the goal is news only when this walk crossed it, the chosen number only when one was chosen and reached', () => {
  assert.equal(of({ aim: aim({ base: 9000 }), today: 9500 }).head, 'time');
  assert.equal(of({ aim: aim(), today: 8999 }).head, 'time');
  assert.equal(of({ aim: aim(), today: 9500, goal: null }).head, 'time');
  assert.equal(of({ aim: aim({ steps: 1001 }) }).head, 'time');
  assert.equal(of({ aim: aim({ steps: 900, piece: 'moulin' }) }).head, 'time');
});

test('the longest needs three walks before it, and to be longer than every one', () => {
  assert.equal(of({ walk: walk(1000), others: [walk(900), walk(800)] }).head, 'time');
  assert.equal(of({ walk: walk(1000), others: [walk(900), walk(800), walk(1000)] }).head, 'time');
});

test('the second line is the next that holds, in the same order', () => {
  assert.deepEqual(of({ others: [], drawing: half, aim: aim({ steps: 500 }), today: 9000 }), { head: 'first', under: 'goal' });
  assert.deepEqual(of({ plan: { nth: 3, over: true }, drawing: whole }), { head: 'over', under: 'week' });
  assert.deepEqual(of({ aim: aim({ steps: 500 }), drawing: half }), { head: 'aim', under: 'colour' });
  assert.deepEqual(of({ drawing: half }), { head: 'colour', under: null });
});

test('who moves in is said under the drawing that is painted', () => {
  assert.deepEqual(of({ drawing: whole, moved: true, others: [] }), { head: 'painted', under: 'moved' });
  assert.deepEqual(of({ drawing: whole, moved: false, others: [] }), { head: 'painted', under: 'first' });
  assert.deepEqual(of({ drawing: whole, moved: true, plan: { nth: 3, over: false } }), { head: 'week', under: 'painted' });
});

test('500 steps or fewer missing are on their way, when there is nothing else to say', () => {
  assert.deepEqual(of({ drawing: { whole: false, missing: 500 } }), { head: 'colour', under: 'soon' });
  assert.deepEqual(of({ drawing: { whole: false, missing: 501 } }), { head: 'colour', under: null });
  assert.deepEqual(of({ drawing: { whole: false, missing: 20 }, others: [] }), { head: 'first', under: 'colour' });
});

test('brisk minutes against the plan: as asked up to two above, more from three on, fewer below', () => {
  const { againstPlan } = require('../src/rules/news.ts');
  assert.deepEqual([7, 8, 10, 11, 27].map((minutes) => againstPlan(minutes, 8)), ['fewer', 'enough', 'enough', 'more', 'more']);
});
