// Which touches are kept from a screen that has just come (src/look/settle.ts).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function settle() {
  const text = fs.readFileSync(path.join(__dirname, '../src/look/settle.ts'), 'utf8');
  const { outputText } = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const made = { exports: {} };
  const clock = { now: 1000 };
  new Function('exports', 'performance', outputText)(made.exports, { now: () => clock.now });
  // at: when the finger was down; told: when the app hears of it, later on a busy phone
  const touch = (x, y, at, told = at) => { clock.now = told; return made.exports.settling({ pageX: x, pageY: y, timestamp: at }); };
  const turned = (at) => { clock.now = at; made.exports.turned(); };
  return { touch, turned, clock, settling: made.exports.settling };
}

test('the second half of a double tap does not press what has come under the finger', () => {
  const { touch, turned } = settle();
  assert.equal(touch(200, 700, 1000), false);
  turned(1020);
  assert.equal(touch(206, 694, 1180), true);
  assert.equal(touch(206, 694, 1700), false, 'the next one, half a second later, is meant');
});

test('a touch somewhere else counts at once, and so does the first of all', () => {
  const { touch, turned } = settle();
  turned(990);
  assert.equal(touch(290, 830, 1000), false, 'the app has just opened: nothing was touched before');
  turned(1020);
  assert.equal(touch(60, 90, 1100), false);
});

test('a button that stays may be touched as fast as one can', () => {
  const { touch } = settle();
  for (let at = 1000; at < 2000; at += 90) assert.equal(touch(300, 400, at), false);
});

test('a busy phone changes nothing: what counts is when the finger was down', () => {
  const { touch, turned } = settle();
  touch(200, 700, 1000, 1300);
  turned(1500);
  assert.equal(touch(200, 700, 1200, 1900), true, 'a double tap, told late');
  const other = settle();
  other.touch(200, 700, 1000, 1300);
  other.turned(1500);
  assert.equal(other.touch(100, 300, 1650, 1700), false, 'another place, 150 ms after the late screen');
});

test('who tries again because nothing seemed to happen does not press what comes in that moment', () => {
  const { touch, turned } = settle();
  touch(200, 700, 1000);
  turned(2000);
  assert.equal(touch(200, 700, 2100), true);
  assert.equal(touch(200, 700, 2600), false);
});

test('the click of a second half that slides on to another button does not press that one either', () => {
  const { touch, turned, clock, settling } = settle();
  touch(200, 700, 1000);
  turned(1020);
  assert.equal(touch(203, 698, 1180), true, 'it began on one row of a sheet that is still rising');
  clock.now = 1240;
  assert.equal(settling({ pageX: 203, pageY: 698, timeStamp: 1240 }), true, 'and its click is given to the row below');
});

test('a phone whose touches carry no true time holds a button back for a second at most', () => {
  const { touch, turned } = settle();
  touch(200, 700, 0, 1000);
  turned(1010);
  assert.equal(touch(200, 700, 0, 1900), true);
  assert.equal(touch(200, 700, 0, 2100), false);
});

test('a keyboard or a screen reader has no place on the screen and is never kept waiting', () => {
  const { touch, turned, settling } = settle();
  touch(200, 700, 1000);
  turned(1010);
  assert.equal(settling({}), false);
});
