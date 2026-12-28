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

const { LINES, halfHour, planReminders } = require('../src/rules/reminders.ts');
const { addDays, dayOf, daysFrom } = require('../src/rules/day.ts');

const at = (...parts) => new Date(...parts).getTime();
const plan = (now, more = {}) => planReminders({ now, on: true, hour: 18, minute: 0, reachedToday: false, gentle: false, ...more });
const days = (list) => list.map(({ id }) => id.slice('bream-'.length));
const clock = ({ at }) => `${new Date(at).getHours()}:${new Date(at).getMinutes()}`;

test('one a day for the seven days from today, over New Year', () => {
  const list = plan(at(2026, 11, 29, 9, 0));
  assert.deepEqual(days(list), daysFrom('2026-12-29', '2027-01-04'));
  assert.deepEqual(list.map((r) => dayOf(new Date(r.at))), days(list));
  assert.ok(list.every((r) => clock(r) === '18:0' && r.title && r.text));
  assert.equal(new Set(list.map((r) => r.text)).size, 7);
});

test('off: nothing at all', () => {
  assert.deepEqual(plan(at(2026, 11, 26, 9, 0), { on: false }), []);
});

test('the time stays on the wall when the clocks change', () => {
  for (const [now, gaps] of [
    [at(2027, 2, 26, 5, 0), [24, 23, 24, 24, 24, 24]], // 28 March 2027: an hour less
    [at(2026, 9, 23, 5, 0), [24, 25, 24, 24, 24, 24]], // 25 October 2026: an hour more
  ]) {
    for (const [hour, minute] of [[6, 0], [18, 30], [22, 0]]) {
      const list = plan(now, { hour, minute });
      assert.equal(list.length, 7);
      assert.ok(list.every((r) => clock(r) === `${hour}:${minute}`), `${hour}:${minute}`);
      assert.deepEqual(list.slice(1).map((r, i) => (r.at - list[i].at) / 3_600_000), gaps);
    }
  }
});

test('late in the evening today is over, and a minute before it is not', () => {
  assert.deepEqual(days(plan(at(2026, 11, 26, 23, 30))), daysFrom('2026-12-27', '2027-01-01'));
  assert.equal(days(plan(at(2026, 11, 26, 18, 0)))[0], '2026-12-27', 'at the very time it is too late');
  assert.equal(days(plan(at(2026, 11, 26, 17, 59)))[0], '2026-12-26');
});

test('once the flag is reached today says nothing, the other days stay as they were', () => {
  const now = at(2026, 11, 26, 9, 0);
  assert.deepEqual(plan(now, { reachedToday: true }), plan(now).slice(1));
});

test('a day says the same whenever it is planned, and no line comes twice within a week', () => {
  const said = new Map();
  for (let i = 0; i < 400; i++) {
    for (const { id, title, text } of plan(at(2026, 0, 1 + i, 3, 0))) {
      const line = `${title}: ${text}`;
      assert.equal(said.get(id) ?? line, line, id);
      said.set(id, line);
    }
  }
  const lines = [...said.values()];
  for (let i = 0; i + 7 <= lines.length; i++) assert.equal(new Set(lines.slice(i, i + 7)).size, 7, `from day ${i}`);
  assert.equal(new Set(lines).size, 14);
  assert.ok(said.has(`bream-${addDays('2026-01-01', 399)}`));
});

test('the lines are fourteen, for adults and short: no number, no reproach, no shout, no series', () => {
  assert.equal(LINES.length, 14);
  assert.equal(new Set(LINES.map(([, text]) => text)).size, 14);
  for (const line of LINES.flat()) {
    assert.doesNotMatch(line, /[0-9!]|oubli|raté|pas encore|manqu|série|objectif/i, line);
    assert.doesNotMatch(line, /voisins|poisson|pinceau|fenêtre/i, `for children: ${line}`);
    assert.doesNotMatch(line, /'| [?:;]/, `typography: ${line}`);
    assert.ok(line.length <= 70, line);
  }
  const now = at(2026, 11, 26, 9, 0);
  assert.deepEqual(plan(now, { gentle: true }), plan(now));
});

test('no line comes again within two weeks', () => {
  const texts = [];
  for (let i = 0; i < 60; i += 7) texts.push(...plan(at(2026, 0, 1 + i, 3, 0)).map((r) => r.text));
  for (let i = 0; i + 14 <= texts.length; i++) assert.equal(new Set(texts.slice(i, i + 14)).size, 14, `from day ${i}`);
});

test('the time goes by half hours and stays between 6 and 22 o’clock', () => {
  const to = (hour, minute, way) => Object.values(halfHour(hour, minute, way)).join(':');
  assert.equal(to(18, 0, 1), '18:30');
  assert.equal(to(18, 0, -1), '17:30');
  assert.equal(to(18, 45, 1), '19:0', 'a time between two half hours comes to the next one');
  assert.equal(to(18, 45, -1), '18:30');
  assert.equal(to(6, 0, -1), '6:0');
  assert.equal(to(22, 0, 1), '22:0');
  assert.equal(to(3, 0, 1), '6:0');
  assert.equal(to(23, 30, -1), '22:0');
});
