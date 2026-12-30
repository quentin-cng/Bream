// The history that the screens read, over a false source, shelf and app. The clock is the tests'.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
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

const { createHistory, merge, pack, shownKept, stretchOf, unpack } = require('../src/health/historyStore.ts');
const { addDays, daysFrom } = require('../src/rules/day.ts');

const today = '2026-09-22';
const day = (date, steps = null) => ({ date, steps, metres: null, floors: null, minutes: null, kcal: null });
const full = (date, steps) => ({ date, steps, metres: 3, floors: 1, minutes: 2, kcal: 4 });
const settle = () => new Promise((resolve) => setImmediate(resolve));
const clock = (t, hour = 12, minute = 0) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: new Date(2026, 8, 22, hour, minute) });
};

// A source that notes what it is asked. Each part may be replaced.
function world({ file = null, ...parts } = {}) {
  const asked = [];
  const source = {
    example: false,
    status: async () => 'asked',
    days: async (from, to) => daysFrom(from, to).map((date) => full(date, 100)),
    hours: async () => Array(24).fill(1),
    begins: async () => null,
    watch: (changed) => { source.changed = changed; return () => {}; },
    ...parts,
  };
  for (const name of ['days', 'hours', 'begins']) {
    const real = source[name];
    source[name] = (...args) => { asked.push([name, ...args]); return real(...args); };
  }
  const shelf = { text: file, writes: 0, read: () => shelf.text, write: (text) => { shelf.text = text; shelf.writes += 1; } };
  const app = { addEventListener: (type, listener) => { app.listener = listener; } };
  return { source, shelf, app, asked, history: createHistory(source, shelf, app) };
}
const stepsOn = (history, date) => history.get().days.find((each) => each.date === date)?.steps;
const last = (history) => history.get().days.at(-1);

const keptOn = (on, days, status = 'asked') => pack({ status, begins: days[0].date, days }, on);

test('merging lays the answer over what is known, leaves no day out and ends today', () => {
  const merged = merge([day('2026-09-18', 1), day('2026-09-21', 2)], [day('2026-09-21', null), day('2026-09-23', 9)], today);
  assert.deepEqual(merged, [day('2026-09-18', 1), day('2026-09-19'), day('2026-09-20'), day('2026-09-21'), day(today)]);
  assert.deepEqual(merge([], [], today), [day(today)]);
});

test('all five values are kept, however old the day', () => {
  const merged = merge([], [full(addDays(today, -2000), 5), full(addDays(today, -399), 6)], today);
  assert.deepEqual(merged[0], full(addDays(today, -2000), 5));
  const read = unpack(pack({ status: 'asked', begins: null, days: merged }, today));
  assert.deepEqual(read.days, merged);
  assert.match(pack({ status: 'asked', begins: null, days: merged }, today), /"days":\[\[5,3,1,2,4\],null,/);
});

test('a file that kept only the steps of its old days loads, and what Health says fills them', () => {
  const file = '{"v":1,"on":"2026-09-22","status":"asked","begins":"2025-01-01","first":"2025-08-01","days":[4000' + ',null'.repeat(416) + ',[8,6,null,2,1]]}';
  const kept = unpack(file);
  assert.deepEqual(kept.days[0], day('2025-08-01', 4000));
  const merged = merge(kept.days, [full('2025-08-01', 4000)], today);
  assert.deepEqual(merged[0], full('2025-08-01', 4000));
});

test('what to ask: five weeks, the rest of 400 days, then all before', () => {
  assert.deepEqual(stretchOf('recent', today, null), ['2026-08-19', today]);
  assert.deepEqual(stretchOf('year', today, null), ['2025-08-19', '2026-08-18']);
  assert.equal(daysFrom('2025-08-19', today).length, 400);
  assert.deepEqual(stretchOf('older', today, '2024-01-05'), ['2024-01-05', '2025-08-18']);
  assert.deepEqual(stretchOf('older', today, '2025-08-18'), ['2025-08-18', '2025-08-18']);
  for (const begins of [null, '2025-08-19', today]) assert.equal(stretchOf('older', today, begins), null);
});

test('a number of today is shown only if it was kept today, older days always', () => {
  const kept = { on: today, days: [day('2026-09-20', 7), day('2026-09-21', 8), day(today, 9)] };
  assert.deepEqual(shownKept(kept, today), kept.days);
  assert.deepEqual(shownKept(kept, '2026-09-24'), [...kept.days, day('2026-09-23'), day('2026-09-24')]);
  // A clock that went back a day: what was kept as yesterday is today, and was not kept today.
  assert.deepEqual(shownKept(kept, '2026-09-21'), [day('2026-09-20', 7), day('2026-09-21')]);
});

test('a file that was kept loads, a broken one is nothing', () => {
  const file = '{"v":1,"on":"2026-09-22","status":"asked","begins":"2026-09-20","first":"2026-09-20","days":[7,[8,6,null,2,1],null]}';
  assert.deepEqual(unpack(file), {
    on: today, status: 'asked', begins: '2026-09-20',
    days: [day('2026-09-20', 7), { date: '2026-09-21', steps: 8, metres: 6, floors: null, minutes: 2, kcal: 1 }, day(today)],
  });
  for (const broken of [null, '', '{', '[]', 'null', file.replace('"v":1', '"v":2'), file.replace('[7,', '["7",'), file.replace('"days"', '"other"')]) {
    assert.equal(unpack(broken), null, String(broken));
  }
});

test('the first call shows what was kept at once, then what Health says', async (t) => {
  clock(t);
  let answer;
  const { history } = world({
    file: keptOn(today, [day('2026-09-21', 8), day(today, 9)]),
    days: (from, to) => new Promise((resolve) => { answer = () => resolve(daysFrom(from, to).map((date) => day(date, 50))); }),
  });
  assert.deepEqual(history.get().days, [day('2026-09-21', 8), day(today, 9)]);
  assert.equal(history.get().status, 'asked');
  assert.equal(history.get().at, null);
  await settle();
  answer();
  await settle();
  assert.equal(last(history).steps, 50);
  assert.equal(history.get().at, Date.now());

  const older = world({ file: keptOn('2026-09-21', [day('2026-09-20', 7), day('2026-09-21', 8)]), status: () => new Promise(() => {}) });
  assert.deepEqual(older.history.get().days, [day('2026-09-20', 7), day('2026-09-21', 8), day(today)]);
  assert.deepEqual(world({ status: () => new Promise(() => {}) }).history.get(), { status: 'waiting', example: false, days: [day(today)], begins: null, at: null, whole: false });
});

test('all of it is there only when the oldest days have come, and at once when they were kept', async (t) => {
  clock(t);
  const seen = [];
  const { history, shelf } = world({ begins: async () => '2024-01-05' });
  history.subscribe(() => { const { whole, days } = history.get(); seen.push([whole, days[0].date]); });
  await history.refresh();
  assert.ok(seen.some(([whole, first]) => !whole && first > '2024-01-05'));
  assert.deepEqual([...new Set(seen.filter(([whole]) => whole).map(([, first]) => first))], ['2024-01-05']);
  assert.equal(world({ file: shelf.text }).history.get().whole, true);
  // The app was ended before the oldest days had come.
  assert.equal(world({ file: pack({ status: 'asked', begins: '2024-01-05', days: [day('2025-08-19', 5)] }, today) }).history.get().whole, false);
  history.erase();
  assert.equal(history.get().whole, false);
  // Nothing before the last five weeks: whole all the same.
  const young = world();
  await young.history.refresh();
  assert.equal(young.history.get().whole, true);
  // Not linked yet: nothing is on its way. Linked, the days come, and only the last of them make it whole.
  let status = 'new';
  const late = world({ status: async () => status, begins: async () => '2024-01-05' });
  await late.history.refresh();
  assert.equal(late.history.get().whole, true);
  const then = [];
  late.history.subscribe(() => { const { whole, days } = late.history.get(); then.push([whole, days[0].date]); });
  status = 'asked';
  await late.history.refresh();
  assert.deepEqual(then[0], [false, '2026-08-19']);
  assert.deepEqual(then.at(-1), [true, '2024-01-05']);
  assert.ok(then.every(([whole, first]) => !whole || first === '2024-01-05'));
  // Health does not answer and nothing was kept: nothing is on its way either.
  t.mock.method(console, 'warn', () => {});
  const broken = world({ status: async () => 'error' });
  await broken.history.refresh();
  assert.deepEqual([broken.history.get().status, broken.history.get().whole], ['error', true]);
});

test('until Health has answered for the first time nothing is said of it, and nothing kept', async (t) => {
  clock(t);
  for (const status of ['new', 'none', 'asked']) {
    let answer;
    const { history, shelf } = world({ status: () => new Promise((resolve) => { answer = () => resolve(status); }) });
    const seen = [history.get().status];
    history.subscribe(() => seen.push(history.get().status));
    await settle();
    assert.equal(shelf.text, null);
    answer();
    await settle();
    assert.deepEqual([...new Set(seen)], ['waiting', status], 'never another one in between');
    assert.equal(unpack(shelf.text).status, status);
  }
});

test('erased, nothing of it is left on the shelf, and what may be read is read anew', async (t) => {
  clock(t);
  t.mock.method(console, 'warn', () => {});
  let answer = async (from, to) => daysFrom(from, to).map((date) => full(date, 100));
  const { source, shelf, app, history, asked } = world({ days: (from, to) => answer(from, to), begins: async () => '2024-01-05' });
  await history.refresh();
  await history.askHours(today);
  assert.equal(history.hours(today)[8], 1);

  answer = () => new Promise(() => {});
  asked.length = 0;
  history.erase();
  assert.deepEqual(history.get(), { status: 'waiting', example: false, days: [day(today)], begins: null, at: null, whole: false });
  assert.equal(history.hours(today)[8], null);
  assert.equal(shelf.text, '');
  await settle();
  assert.deepEqual(asked, [['days', '2026-08-19', today]]);

  const next = createHistory({ ...source, status: () => new Promise(() => {}) }, shelf, app); // the next start, before anything was read again
  assert.equal(next.get().status, 'waiting');
  assert.deepEqual(next.get().days, [day(today)]);
  assert.equal(console.warn.mock.callCount(), 0);
});

test('the recent days are asked first, the older ones once, and all is kept', async (t) => {
  clock(t);
  const { history, asked, shelf } = world({ begins: async () => '2024-01-05' });
  let told = 0;
  history.subscribe(() => { told += 1; });
  await settle();
  assert.deepEqual(asked, [['days', '2026-08-19', today], ['days', '2025-08-19', '2026-08-18'], ['begins'], ['days', '2024-01-05', '2025-08-18']]);
  assert.equal(history.get().days[0].date, '2024-01-05');
  assert.deepEqual(history.get().days[0], full('2024-01-05', 100));
  assert.equal(history.get().begins, '2024-01-05');
  assert.equal(history.get().days.length, daysFrom('2024-01-05', today).length);
  assert.ok(told >= 3);
  assert.deepEqual(unpack(shelf.text).days, history.get().days);

  asked.length = 0;
  const { writes } = shelf;
  await history.refresh();
  assert.deepEqual(asked, [['days', '2026-08-19', today]]);
  assert.equal(shelf.writes, writes, 'the same days are not written twice');
});

test('nothing seen at all is asked for again in full', async (t) => {
  clock(t);
  const { history, asked } = world({ days: async (from, to) => daysFrom(from, to).map((date) => day(date)) });
  await history.refresh();
  await history.refresh();
  assert.equal(asked.filter(([name]) => name === 'begins').length, 2);
});

test('where Health was never asked, or is not, no day is asked for', async (t) => {
  clock(t);
  for (const status of ['new', 'none']) {
    const { history, asked } = world({ status: async () => status });
    await history.refresh();
    assert.equal(history.get().status, status);
    await history.askHours(today);
    assert.deepEqual(asked, []);
  }
});

test('a failing source keeps what there is, and is told only when there is nothing', async (t) => {
  clock(t);
  t.mock.method(console, 'warn', () => {});
  let broken = true;
  const fails = () => { if (broken) throw new Error('the phone is locked'); };
  const source = {
    days: async (from, to) => { fails(); return daysFrom(from, to).map((date) => full(date, 100)); },
  };
  const kept = world({ ...source, file: keptOn(today, [day(today, 9)]) });
  await kept.history.refresh();
  assert.equal(kept.history.get().status, 'asked');
  assert.deepEqual(kept.history.get().days, [day(today, 9)]);

  const empty = world(source);
  await empty.history.refresh();
  assert.equal(empty.history.get().status, 'error');
  assert.equal(empty.shelf.text, null, 'an error is not kept');
  broken = false;
  await empty.history.refresh();
  assert.equal(empty.history.get().status, 'asked');
  assert.equal(last(empty.history).steps, 100);
  broken = true;
  await empty.history.refresh();
  assert.equal(empty.history.get().status, 'asked');
  assert.equal(last(empty.history).steps, 100);

  const unknown = world({ status: async () => 'error' });
  await unknown.history.refresh();
  assert.equal(unknown.history.get().status, 'error');
  assert.deepEqual(unknown.asked, []);
});

test('a shelf that fails does not stop the history', async (t) => {
  clock(t);
  t.mock.method(console, 'warn', () => {});
  const { source, app } = world();
  const history = createHistory(source, { read: () => { throw new Error('gone'); }, write: () => { throw new Error('full'); } }, app);
  await history.refresh();
  assert.equal(last(history).steps, 100);
});

test('requests do not overlap: a call during one is followed by one more, whose answer stays', async (t) => {
  clock(t);
  const open = [];
  const { history, asked } = world({
    days: (from, to) => new Promise((resolve) => { open.push((steps) => resolve(daysFrom(from, to).map((date) => day(date, steps)))); }),
  });
  const first = history.refresh();
  await settle();
  const second = history.refresh();
  history.refresh();
  await settle();
  assert.equal(asked.length, 1);
  assert.equal(first, second);
  open.shift()(10);
  await settle();
  // The older days of the first round, then the one round that was asked for meanwhile.
  open.shift()(10);
  await settle();
  assert.equal(last(history).steps, 10);
  assert.deepEqual(asked.map(([name, from]) => from ?? name), ['2026-08-19', '2025-08-19', 'begins', '2026-08-19']);
  open.shift()(20);
  await settle();
  assert.equal(last(history).steps, 20);
  assert.equal(open.length, 0);
});

test('an answer asked before midnight does not become the number of the new day', async (t) => {
  clock(t, 23, 59);
  const open = [];
  const { history, asked } = world({
    days: (from, to) => new Promise((resolve) => { open.push(() => resolve(daysFrom(from, to).map((date) => day(date, 4000)))); }),
  });
  history.get();
  await settle();
  t.mock.timers.tick(61_001); // past midnight: the timer of the history fires
  assert.deepEqual(last(history), day('2026-09-23'), 'the new day is there at once, empty');
  open.shift()();
  await settle();
  assert.equal(stepsOn(history, today), 4000);
  assert.deepEqual(last(history), day('2026-09-23'));
  open.shift()();
  await settle();
  assert.deepEqual(asked.at(-1), ['days', '2026-08-20', '2026-09-23']);
  open.shift()();
  await settle();
  assert.equal(last(history).steps, 4000);
});

test('midnight comes again every day', async (t) => {
  clock(t, 23, 59);
  const { history, asked } = world();
  history.get();
  await settle();
  for (const date of ['2026-09-23', '2026-09-24']) {
    asked.length = 0;
    t.mock.timers.tick(date === '2026-09-23' ? 61_001 : 24 * 3_600_000);
    await settle();
    assert.equal(last(history).date, date);
    assert.equal(asked.at(-1)[2], date);
  }
});

test('the app coming back, a change in Health and an open paper place ask again', async (t) => {
  clock(t);
  const { history, asked, app, source } = world();
  await history.refresh();
  const rounds = () => asked.filter(([name, , to]) => name === 'days' && to === today).length;
  assert.equal(rounds(), 1);
  app.listener('background');
  await settle();
  assert.equal(rounds(), 1);
  app.listener('active');
  await settle();
  assert.equal(rounds(), 2);
  source.changed();
  await settle();
  assert.equal(rounds(), 3);
  history.watchWhile(true);
  history.watchWhile(true);
  t.mock.timers.tick(15_000);
  await settle();
  assert.equal(rounds(), 4);
  history.watchWhile(false);
  t.mock.timers.tick(60_000);
  await settle();
  assert.equal(rounds(), 4);
});

test('today as the island was told it is shown at once, and written with the next round', async (t) => {
  clock(t);
  const { shelf, history } = world();
  await history.refresh();
  const writes = shelf.writes;
  let told = 0;
  history.subscribe(() => { told += 1; });
  history.learn(full(today, 130));
  assert.deepEqual([stepsOn(history, today), told, shelf.writes], [130, 1, writes]);
  history.learn(full(today, 130)); // nothing new
  history.learn(full(addDays(today, -1), 9)); // not today: read before midnight, heard after it
  assert.deepEqual([stepsOn(history, today), stepsOn(history, addDays(today, -1)), told], [130, 100, 1]);
});

test('today never goes back while it lasts, here, on the island and after a new start; the day before is what Health says', async (t) => {
  clock(t);
  let steps = 6200;
  const days = async (from, to) => daysFrom(from, to).map((date) => full(date, date === today ? steps : (steps ?? 5000) - 5000));
  const { shelf, history } = world({ days });
  await history.refresh();
  steps = 5800; // a watch and a phone have settled who counted a walk
  await history.refresh();
  assert.deepEqual([stepsOn(history, today), stepsOn(history, addDays(today, -1))], [6200, 800]);
  assert.equal(history.learn(full(today, 5900)).steps, 6200);
  steps = null;
  await history.refresh();
  assert.equal(stepsOn(history, today), 6200);
  steps = 5800;
  const next = world({ file: shelf.text, days });
  await next.history.refresh();
  assert.equal(stepsOn(next.history, today), 6200);
  steps = 6250;
  await next.history.refresh();
  assert.equal(stepsOn(next.history, today), 6250);
  t.mock.timers.setTime(new Date(2026, 8, 23, 0, 5).getTime());
  steps = 6000;
  await next.history.refresh();
  assert.equal(stepsOn(next.history, today), 6000);
});

test('a day is not learnt while Health may not be asked', async (t) => {
  clock(t);
  const { history } = world({ status: async () => 'new' });
  await history.refresh();
  history.learn(full(today, 130));
  assert.equal(stepsOn(history, today), null);
});

test('the hours of a day are asked one request at a time and kept when the next one fails', async (t) => {
  clock(t);
  t.mock.method(console, 'warn', () => {});
  const open = [];
  const { history, asked } = world({ hours: () => new Promise((resolve, reject) => { open.push({ resolve, reject }); }) });
  await history.refresh();
  const unknown = history.hours(today);
  assert.deepEqual(unknown, Array(24).fill(null));
  assert.equal(history.hours(today), unknown, 'the same list until there is another: React compares');
  let told = 0;
  history.subscribe(() => { told += 1; });
  const hourly = () => asked.filter(([name]) => name === 'hours').length;
  history.askHours(today);
  history.askHours(today);
  await settle();
  assert.equal(hourly(), 1);
  open.shift().resolve(Array(24).fill(1));
  await settle();
  assert.equal(hourly(), 2);
  assert.equal(history.hours(today)[0], 1);
  open.shift().reject(new Error('the phone is locked'));
  await settle();
  assert.equal(history.hours(today)[0], 1);
  assert.equal(told, 1);
});

test('the phone keeps the file aside and then moves it, and reads the one aside when the other is gone', () => {
  const disk = new Map();
  const steps = [];
  class File {
    constructor(folder, name) { this.name = `${folder}/${name}`; }
    get exists() { return disk.has(this.name); }
    textSync() { return disk.get(this.name); }
    write(text) { steps.push(`write ${this.name}`); disk.set(this.name, text); }
    moveSync(to, options) { steps.push(`move ${this.name} ${to.name} ${options.overwrite}`); disk.set(to.name, disk.get(this.name)); disk.delete(this.name); }
  }
  const load = Module._load;
  Module._load = (request, ...rest) => (request === 'expo-file-system' ? { File, Paths: { cache: 'cache' } } : load(request, ...rest));
  try {
    const { shelf } = require('../src/health/shelf.ts');
    assert.equal(shelf.read(), null);
    shelf.write('one');
    assert.deepEqual(steps, ['write cache/history.json.new', 'move cache/history.json.new cache/history.json true']);
    assert.equal(shelf.read(), 'one');
    disk.set('cache/history.json.new', 'half');
    assert.equal(shelf.read(), 'one');
    disk.delete('cache/history.json');
    assert.equal(shelf.read(), 'half');
  } finally {
    Module._load = load;
  }
});

test('asked again with nothing new, the days stay the same list', async (t) => {
  clock(t);
  const { history } = world();
  await history.refresh();
  const { days } = history.get();
  await history.refresh();
  assert.equal(history.get().days, days);
});

test('after Health was asked again the older days are read once more', async (t) => {
  clock(t);
  const { history, asked } = world();
  await history.refresh();
  asked.length = 0;
  await history.refresh();
  assert.equal(asked.filter(([name]) => name === 'days').length, 1, 'only the recent days');
  asked.length = 0;
  await history.anew();
  assert.deepEqual(asked.filter(([name]) => name === 'days').map(([, from]) => from), ['2026-08-19', '2025-08-19']);
});
