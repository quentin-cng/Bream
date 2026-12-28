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

const { aimsOf, alsoOf, stepsIn } = require('../src/rules/aims.ts');

const FREE = { kind: 'free', steps: null };
const walk = { minutes: 20, brisk: 8 };
const firstOf = (missing, toGoal, plan) => aimsOf({ missing, toGoal, plan }).first;

test('what there is to choose from: the plan’s walk, the drawing, the goal, and always last wherever one likes', () => {
  assert.deepEqual(aimsOf({ missing: 900, toGoal: 2500 }).offers, [{ kind: 'piece', steps: 900 }, { kind: 'goal', steps: 2500 }, FREE]);
  assert.deepEqual(aimsOf({ missing: 900, toGoal: 2500, plan: walk }).offers.map((offer) => offer.kind), ['plan', 'piece', 'goal', 'free']);
  assert.deepEqual(aimsOf({ missing: null, toGoal: null }).offers, [FREE]);
  assert.deepEqual(aimsOf({ missing: 0, toGoal: -300 }).offers, [FREE]); // both are reached
  assert.deepEqual(aimsOf({ missing: 20000, toGoal: 13000 }).offers, [FREE]); // no walk of today
});

test('what stands chosen: the plan’s walk, else the drawing within 4 000 steps, else the goal within 4 000, else wherever one likes', () => {
  assert.equal(firstOf(900, 2500, walk).kind, 'plan');
  assert.deepEqual(firstOf(4000, 2500), { kind: 'piece', steps: 4000 });
  assert.deepEqual(firstOf(4001, 4000), { kind: 'goal', steps: 4000 });
  assert.deepEqual(firstOf(4001, 4001), FREE);
  assert.deepEqual(firstOf(null, -300), FREE);
});

test('a walk of so many minutes is a hundred steps a minute', () => {
  assert.equal(stepsIn(25), 2500);
  assert.equal(stepsIn(12.9), 1200);
});

test('what the plan’s walk brings besides: as many steps as are missing are enough', () => {
  const plan = { kind: 'plan', steps: null, minutes: 25, brisk: 8 };
  assert.deepEqual(alsoOf(plan, { missing: 2500, toGoal: 2501 }), { goal: false, piece: true });
  assert.deepEqual(alsoOf(plan, { missing: 2501, toGoal: 2500 }), { goal: true, piece: false });
  assert.deepEqual(alsoOf(plan, { missing: 100, toGoal: 100 }), { goal: true, piece: true });
  assert.deepEqual(alsoOf(plan, { missing: 0, toGoal: 0 }), { goal: false, piece: false }); // reached is nothing to reach
  assert.deepEqual(alsoOf(plan, { missing: null, toGoal: null }), { goal: false, piece: false });
});

test('the drawing’s walk says the goal with it, the goal’s walk the drawing, at the edge both', () => {
  const left = { missing: 3000, toGoal: 3000 };
  assert.deepEqual(alsoOf({ kind: 'piece', steps: 3000 }, left), { goal: true, piece: false });
  assert.deepEqual(alsoOf({ kind: 'goal', steps: 3000 }, left), { goal: false, piece: true });
  assert.deepEqual(alsoOf({ kind: 'piece', steps: 2999 }, { missing: 2999, toGoal: 3000 }), { goal: false, piece: false });
  assert.deepEqual(alsoOf({ kind: 'goal', steps: 2999 }, { missing: 3000, toGoal: 2999 }), { goal: false, piece: false });
  assert.deepEqual(alsoOf(FREE, left), { goal: false, piece: false });
});
