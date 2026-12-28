// The walking plan: its table, when a walk counts, how a week goes on, the end of the eight weeks, the brisk minutes and what is kept.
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

const { atLevel, beenAway, begun, dueOn, levelOf, nextWalk, offerOf, offersPlan, planOf, smallOf, staying, timeWalked, weekBefore, weekWalks, withWalk } = require('../src/rules/plan.ts');
const { addDays } = require('../src/rules/day.ts');
const { UNSEEN, watched } = require('../src/rules/brisk.ts');
const { aimsOf } = require('../src/rules/aims.ts');
const { read, write } = require('../src/keep/save.ts');
const { createWalks, readKept } = require('../src/walk/kept.ts');
const { phoneWalker } = require('../src/walk/phoneWalker.ts');

const START = '2026-12-26';
let made = 0;
// A walk of the plan on a day, long enough unless told.
const walk = (plan, day, felt = null, seconds = nextWalk(plan).minutes * 60) => ({ id: `w${(made += 1)}`, day, seconds, felt });
const go = (plan, day, felt, picked, seconds) => withWalk(plan, walk(plan, day, felt, seconds), nextWalk(plan).minutes, picked);
// A whole week of three walks, one a day from a day on.
const week = (plan, from, felts = [null, null, null], picked) =>
  felts.reduce((now, felt, i) => go(now, addDays(from, 2 * i), felt, i === 2 ? picked : undefined), plan);
const at = (level, index, more) => ({ ...begun(level, START), week: index, ...more });

test('eight weeks of three levels, two ordinary walks and a long one, as decided', () => {
  const decided = [
    '10,0/12,2 10,2/15,3 12,4/15,5 15,5/20,6 15,7/20,8 20,8/25,10 20,10/25,12 25,12/30,15',
    '15,3/20,5 15,5/20,6 20,6/25,8 20,8/25,10 25,10/30,12 25,12/35,15 30,15/40,20 30,20/45,25',
    '25,8/30,10 25,10/35,12 30,12/40,15 30,15/40,20 35,18/45,22 40,20/50,25 40,25/55,30 45,30/60,35',
  ];
  decided.forEach((line, i) => line.split(' ').forEach((pair, index) => {
    const [ordinary, long] = pair.split('/').map((one) => one.split(',').map(Number)).map(([minutes, brisk]) => ({ minutes, brisk }));
    assert.deepEqual(weekWalks(i + 1, index), [ordinary, long], `level ${i + 1}, week ${index + 1}`);
    const plan = at(i + 1, index);
    const nth = [plan, go(plan, START), go(go(plan, START), addDays(START, 1))].map(nextWalk);
    assert.deepEqual(nth, [ordinary, ordinary, long]);
  }));
});

test('the level goes by the usual day, and is the first when that is not known', () => {
  const table = [[null, 1], [0, 1], [3999, 1], [4000, 2], [7500, 2], [7501, 3], [30000, 3]];
  for (const [typical, level] of table) assert.equal(levelOf(typical), level, `${typical}`);
});

test('a walk counts when nine tenths of its time were walked, however brisk it was', () => {
  assert.equal(timeWalked(539, 10), false);
  assert.equal(timeWalked(540, 10), true);
  const plan = at(2, 3); // 20 minutes, 8 of them brisk: nothing of the brisk ones is asked here
  assert.equal(go(plan, START, null, undefined, 1079), plan);
  const after = go(plan, START, null, undefined, 1080);
  assert.deepEqual([after.done.length, after.walks, after.seconds, after.last], [1, 1, 1080, START]);
});

test('at most one walk a day counts, and the same walk never twice', () => {
  const plan = go(begun(1, START), START);
  assert.equal(dueOn(plan, START), false);
  assert.equal(go(plan, START), plan);
  assert.equal(dueOn(plan, addDays(START, 1)), true);
  const first = { id: 'same', day: START, seconds: 600, felt: null };
  const once = withWalk(begun(1, START), first, 10);
  assert.equal(withWalk(once, { ...first, day: addDays(START, 1) }, 10), once);
  // Also not on the day that ended a week.
  const whole = week(begun(1, START), START);
  assert.equal(go(whole, addDays(START, 4)), whole);
});

test('the next walk waits, a year long too: nothing is missed, nothing is caught up', () => {
  const plan = go(at(2, 3), START);
  const later = '2027-12-28';
  assert.deepEqual(nextWalk(plan), { minutes: 20, brisk: 8 });
  assert.deepEqual(planOf(JSON.parse(JSON.stringify(plan))), plan);
  const after = go(plan, later);
  assert.deepEqual([after.week, after.done.length, after.walks], [3, 2, 2]);
});

test('a clock that was changed loses nothing', () => {
  const plan = go(at(1, 2), '2030-01-01'); // the phone's clock was far ahead
  assert.equal(beenAway(plan, START), false);
  const after = go(plan, START);
  assert.deepEqual([after.done.length, after.last], [2, START]);
});

test('after the third walk the next week begins by itself', () => {
  const after = week(begun(1, START), START, ['hard', 'good', null]);
  assert.deepEqual([after.week, after.done, after.weeks, after.walks], [1, [], 1, 3]);
  assert.equal(offerOf(['hard', null, 'good'], 0), null);
  assert.equal(offerOf(['easy', 'easy', 'good'], 0), null);
  assert.equal(offerOf(['easy', 'easy', null], 0), null);
});

test('two « Dur » offer the week once more; it is taken or not', () => {
  assert.equal(offerOf(['hard', 'good', 'hard'], 2), 'again');
  const felts = ['hard', 'hard', 'good'];
  assert.deepEqual([week(at(1, 2), START, felts, 'again').week, week(at(1, 2), START, felts, 'again').weeks], [2, 1]);
  assert.equal(week(at(1, 2), START, felts, 'next').week, 3);
  assert.equal(week(at(1, 2), START, felts).week, 3); // never by itself
  assert.equal(week(at(1, 2), START, felts, 'further').week, 3); // not offered
});

test('three « Facile » may go a week further, while there is one to go to', () => {
  const easy = ['easy', 'easy', 'easy'];
  assert.equal(offerOf(easy, 2), 'further');
  assert.equal(week(at(1, 2), START, easy, 'further').week, 4);
  assert.equal(week(at(1, 2), START, easy).week, 3);
  assert.equal(week(at(1, 2), START, easy, 'again').week, 3);
  assert.equal(week(at(1, 5), START, easy, 'further').week, 7);
  assert.equal(offerOf(easy, 6), null);
  assert.equal(offerOf(easy, 7), null);
});

test('after week 8 it is over, with what was walked in all, until the next level or staying is chosen', () => {
  const plan = week(at(1, 7, { walks: 21, seconds: 20000 }), START);
  assert.deepEqual([plan.over, plan.week, plan.done, plan.walks, plan.seconds], [true, 7, [], 24, 20000 + 1500 + 1500 + 1800]);
  assert.equal(dueOn(plan, addDays(START, 30)), false);
  assert.equal(go(plan, addDays(START, 30), null, undefined, 3600), plan);

  const up = atLevel(plan, 2);
  assert.deepEqual([up.level, up.week, up.over, up.walks], [2, 0, false, 24]);

  const stays = staying(plan);
  assert.deepEqual([stays.week, stays.over, nextWalk(stays)], [7, false, { minutes: 25, brisk: 12 }]);
  const round = week(stays, addDays(START, 10));
  assert.deepEqual([round.week, round.over, round.walks], [7, false, 27]); // not said again

  // A week 8 that was hard can be taken once more before it is over.
  assert.deepEqual([week(at(1, 7), START, ['hard', 'hard', null], 'again').over, week(at(1, 7), START, ['hard', 'hard', null]).over], [false, true]);
});

test('another level keeps the week and the walks of it', () => {
  const plan = go(at(1, 4), START);
  const other = atLevel(plan, 3);
  assert.deepEqual([other.level, other.week, other.done.length, nextWalk(other)], [3, 4, 1, { minutes: 35, brisk: 18 }]);
});

test('after more than two weeks without one, the week before is offered once more, once', () => {
  const plan = go(at(2, 3), START);
  assert.equal(beenAway(plan, addDays(START, 14)), false);
  assert.equal(beenAway(plan, addDays(START, 15)), true);
  assert.equal(beenAway(plan, '2028-01-01'), true);
  assert.equal(beenAway(go(begun(1, START), START), '2028-01-01'), false); // there is no week before the first
  const back = weekBefore(plan);
  assert.deepEqual([back.week, back.done, back.walks], [2, [], 1]);
  assert.equal(beenAway(back, addDays(START, 40)), false);
  assert.equal(beenAway(go(back, addDays(START, 40)), addDays(START, 70)), true);
});

test('it is offered from the second day, at once to whoever came for weight, heart or form, until it is put away', () => {
  const save = { plan: null, seen: {}, why: ['more', 'head'], first: START };
  assert.equal(offersPlan(save, START), false);
  assert.equal(offersPlan(save, addDays(START, 1)), true);
  for (const why of ['weight', 'heart', 'shape']) assert.equal(offersPlan({ ...save, why: [why] }, START), true, why);
  assert.equal(offersPlan({ ...save, seen: { plan: START } }, addDays(START, 9)), false);
  assert.equal(offersPlan({ ...save, plan: begun(1, START) }, addDays(START, 9)), false);
});

test('its walk stands first before a walk, and chosen', () => {
  const { offers, first } = aimsOf({ missing: 700, toGoal: 900, plan: { minutes: 20, brisk: 8 } });
  assert.deepEqual(offers.map((offer) => offer.kind), ['plan', 'piece', 'goal', 'free']);
  assert.deepEqual(first, { kind: 'plan', steps: null, minutes: 20, brisk: 8 });
  assert.equal(aimsOf({ missing: 700, toGoal: 900, plan: null }).first.kind, 'piece');
});

test('a whole minute is brisk with 100 steps; what nobody watched counts when it was brisk on the whole', () => {
  // Second by second: a brisk minute, a slow one, a brisk one, half of one.
  let seen = UNSEEN;
  let steps = 0;
  for (let second = 1; second <= 210; second += 1) {
    steps += second <= 60 ? 100 / 60 : second <= 120 ? 99 / 60 : 110 / 60;
    seen = watched(seen, second, steps);
  }
  assert.equal(seen.minutes, 2);
  assert.equal(watched(UNSEEN, 59, 200).minutes, 0);
  assert.equal(watched(UNSEEN, 600, 1100).minutes, 10);
  assert.equal(watched(UNSEEN, 600, 900).minutes, 0);
});

test('what a save has of it is mended, and junk is no plan', () => {
  for (const junk of [undefined, null, 7, 'plan', [], {}, { level: 4, since: START }, { level: 1 }, { level: 1, since: 'x' }]) assert.equal(planOf(junk), null);
  const mended = planOf({ level: 1, since: START, week: -3, done: 'no', weeks: 'many', walks: -1, seconds: NaN, over: 'yes', stays: 1, last: 7, asked: 'x' });
  assert.deepEqual(mended, begun(1, START));
  // A week of three is over: it is never kept like that.
  const three = [1, 2, 3].map((i) => ({ day: addDays(START, i), walk: `${i}`, felt: null }));
  assert.deepEqual([planOf({ level: 1, since: START, week: 2, done: three }).week, planOf({ level: 1, since: START, week: 2, done: three }).done], [3, []]);
  assert.equal(planOf({ level: 1, since: START, week: 7, done: three }).over, true);
  // Through the save and back, and a save from before the plan.
  const plan = go(at(3, 5), START, 'easy');
  assert.deepEqual(read(write({ ...read('{}', START), plan }), START).plan, plan);
  assert.equal(read('{"v":1,"first":"2026-12-01"}', START).plan, null);
  assert.equal(read('{"plan":{"level":"2"}}', START).plan, null);
});

test('the walk that goes is still known as the plan’s after the app was closed', () => {
  const files = {};
  const disk = { texts: () => [files.main ?? null], putAside() {}, write(text) { files.main = text; }, erase() {} };
  const aim = { steps: null, piece: null, day: START, base: 10, plan: { minutes: 20, brisk: 8 } };
  createWalks(disk).aim(aim);
  assert.deepEqual(createWalks(disk).get().aim, aim);
  const kept = (plan) => readKept(JSON.stringify({ aim: { ...aim, plan } })).aim.plan;
  for (const plan of [{ minutes: 0, brisk: 2 }, { minutes: 'x', brisk: 2 }, { minutes: 10 }, 7]) assert.equal(kept(plan), null, JSON.stringify(plan));
  const { plan: _, ...old } = aim;
  assert.deepEqual(readKept(JSON.stringify({ aim: old })).aim, old);
});

test('a phone that cannot tell brisk minutes says nobody counted them', async () => {
  const native = { read: () => ({}), addListener: () => ({ remove() {} }) };
  assert.equal(await phoneWalker(native).brisk({}), null);
  assert.equal(await phoneWalker({ ...native, brisk: async () => 7 }).brisk({}), 7);
  assert.equal(await phoneWalker({ ...native, brisk: async () => { throw new Error('locked'); } }).brisk({}), null);
});

// The short walk for a hard day.
const short = (plan, day, felt = null, seconds = smallOf(plan).minutes * 60, picked) =>
  withWalk(plan, { id: `s${(made += 1)}`, day, seconds, felt, small: true }, smallOf(plan).minutes, picked);

test('the short walk is 10 minutes, none brisk, and 5 where the plan’s own walk has 12 or fewer', () => {
  assert.deepEqual(smallOf(at(1, 2)), { minutes: 5, brisk: 0, small: true }); // 12 minutes
  assert.deepEqual(smallOf(at(1, 1)), { minutes: 5, brisk: 0, small: true }); // 10
  assert.deepEqual(smallOf(at(1, 3)), { minutes: 10, brisk: 0, small: true }); // 15
  const long = at(1, 0, { done: [{ day: START, walk: 'a', felt: null }, { day: START, walk: 'b', felt: null }] });
  assert.equal(smallOf(long).minutes, 5); // the long one of week 1 has 12
});

test('one short walk a week, whichever of the three, and again in the next week', () => {
  for (const nth of [0, 1, 2]) {
    let plan = at(2, 3);
    for (let i = 0; i < nth; i += 1) plan = go(plan, addDays(START, i));
    assert.notEqual(smallOf(plan), null, `walk ${nth + 1}`);
    plan = short(plan, addDays(START, nth));
    if (nth === 2) { assert.deepEqual([plan.week, plan.done], [4, []]); assert.notEqual(smallOf(plan), null); continue; }
    assert.equal(plan.done[nth].small, true);
    assert.equal(smallOf(plan), null);
    const second = withWalk(plan, { id: 'another', day: addDays(START, 5), seconds: 600, felt: null, small: true }, 10);
    assert.equal(second, plan);
    const next = go(go(plan, addDays(START, 6)), addDays(START, 8));
    assert.notEqual(smallOf(next), null);
  }
});

test('a short walk counts by its own minutes', () => {
  const plan = at(2, 3); // 20 minutes are asked, 10 are enough for the short one
  assert.equal(short(plan, START, null, 539), plan);
  const counted = short(plan, START, null, 540);
  assert.deepEqual([counted.walks, counted.seconds, counted.last, counted.done.length], [1, 540, START, 1]);
});

test('what was felt after a short walk counts for nothing; the two others still say how to go on', () => {
  const small = short(at(2, 3), START, 'hard');
  assert.equal(small.done[0].felt, null);
  // « Dur » after the short one and after one more: not two hard walks.
  assert.equal(go(go(small, addDays(START, 2), 'hard', 'again'), addDays(START, 4), null, 'again').week, 4);
  // Two hard whole ones: once more.
  assert.equal(go(go(small, addDays(START, 2), 'hard'), addDays(START, 4), 'hard', 'again').week, 3);
  // Two easy ones beside a short one are not three: no week is left out.
  assert.equal(go(go(small, addDays(START, 2), 'easy'), addDays(START, 4), 'easy', 'further').week, 4);
});

test('the mark of a short walk is kept and mended, and an old plan loads as it is', () => {
  const plan = short(at(2, 3), START);
  assert.deepEqual(read(write({ ...read('{}', START), plan }), START).plan, plan);
  const saved = (more) => planOf({ ...at(2, 3), done: [{ day: START, walk: 'a', felt: 'hard', ...more }] }).done[0];
  assert.deepEqual(saved({ small: true }), { day: START, walk: 'a', felt: null, small: true });
  for (const small of [false, 'yes', 1, null]) assert.deepEqual(saved({ small }), { day: START, walk: 'a', felt: 'hard' }, String(small));
  assert.deepEqual(saved({}), { day: START, walk: 'a', felt: 'hard' });
});

test('the walk that goes keeps the mark over a restart', () => {
  let file = null;
  const disk = { texts: () => [file], putAside: () => {}, write: (text) => { file = text; }, erase: () => { file = null; } };
  const aim = { steps: null, piece: null, day: START, base: 100, plan: { minutes: 10, brisk: 0, small: true } };
  createWalks(disk).aim(aim);
  assert.deepEqual(createWalks(disk).get().aim.plan, aim.plan);
});
