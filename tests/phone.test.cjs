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

const { nativePhone } = require('../src/phone/native.ts');
const { createReminding } = require('../src/phone/remindingStore.ts');
const { fresh } = require('../src/keep/save.ts');

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('without the module the phone can nothing and does no harm', async () => {
  const phone = nativePhone(null);
  assert.deepEqual(phone.can, { feel: false, share: false, pick: false, remind: false });
  phone.feel('done');
  assert.equal(await phone.share([{ name: 'a.csv', type: 'text/csv', text: 'a' }]), false);
  assert.equal(await phone.pick(), null);
  assert.equal(await phone.remind.may(), 'no');
  assert.equal(await phone.remind.ask(), 'no');
  await phone.remind.plan([]);
  phone.remind.touched(() => assert.fail('nobody touched'))();
});

test('with the module every call is handed to it', async () => {
  const heard = [];
  const phone = nativePhone({
    feel: (kind) => heard.push(kind),
    share: async (files) => { heard.push(files[0].name); return true; },
    pick: async () => 'data:image/jpeg;base64,AA==',
    mayRemind: async () => 'new',
    askToRemind: async () => 'yes',
    plan: async (list) => heard.push(list.length),
    addListener: (event, listener) => { heard.push(event, listener); return { remove: () => heard.push('removed') }; },
  });
  assert.deepEqual(phone.can, { feel: true, share: true, pick: true, remind: true });
  phone.feel('tick');
  assert.equal(await phone.share([{ name: 'a.csv', type: 'text/csv', text: 'a' }]), true);
  assert.equal(await phone.pick(), 'data:image/jpeg;base64,AA==');
  assert.equal(await phone.remind.may(), 'new');
  assert.equal(await phone.remind.ask(), 'yes');
  await phone.remind.plan([]);
  const then = () => {};
  phone.remind.touched(then)();
  assert.deepEqual(heard, ['tick', 'a.csv', 0, 'onRemind', then, 'removed']);
});

// The reminding over a false phone, save, history and app. now: Saturday 26 December 2026, 9 h.
function world({ answer = 'yes', may = 'new', reminder = { on: false, hour: 18, minute: 0 }, steps = 1000 } = {}) {
  const day = { date: '2026-12-26', steps, metres: null, floors: null, minutes: null, kcal: null };
  const save = { ...fresh('2026-12-26'), reminder, goals: [{ from: '2026-12-21', steps: 6000 }] };
  const planned = [];
  const listeners = { keep: new Set(), history: new Set(), app: new Set() };
  const tell = (who, ...what) => listeners[who].forEach((listener) => listener(...what));
  const state = { may, asked: 0, save, day };
  const reminding = createReminding(
    {
      may: async () => state.may,
      ask: async () => { state.asked += 1; state.may = answer; return answer; },
      plan: async (list) => { planned.push(list); },
    },
    {
      get: () => state.save,
      set: (change) => { state.save = { ...state.save, ...change }; tell('keep'); },
      subscribe: (listener) => listeners.keep.add(listener),
    },
    { get: () => ({ days: [state.day] }), subscribe: (listener) => listeners.history.add(listener) },
    { addEventListener: (type, listener) => listeners.app.add(listener) },
    () => new Date(2026, 11, 26, 9, 0).getTime(),
  );
  return { reminding, state, planned, tell, ids: () => planned.at(-1).map((r) => r.id.slice(-5)) };
}

test('reminders are planned anew when the app opens, the flag is reached or the setting changes, and only then', async () => {
  const { reminding, state, planned, tell, ids } = world({ may: 'yes' });
  assert.deepEqual(planned, [[]], 'off: whatever was planned before goes');
  await reminding.turn(true);
  assert.equal(ids()[0], '12-26');
  assert.equal(planned.length, 2);

  tell('history'); // Health answered, nothing new
  assert.equal(planned.length, 2);
  state.day = { ...state.day, steps: 6000 };
  tell('history');
  assert.equal(planned.length, 3);
  assert.equal(ids()[0], '12-27', 'the flag is reached: today says nothing');

  tell('app', 'background');
  assert.equal(planned.length, 3);
  tell('app', 'active');
  assert.equal(planned.length, 4);

  state.save = { ...state.save, reminder: { on: true, hour: 19, minute: 30 } };
  tell('keep');
  assert.equal(new Date(planned.at(-1)[0].at).getHours(), 19);
  await reminding.turn(false);
  assert.deepEqual(planned.at(-1), []);
  assert.equal(state.asked, 1, 'turning off asks nothing');
});

test('after a no the switch stays off, and a yes given later in Settings is seen when the app comes back', async () => {
  const { reminding, state, planned, tell } = world({ answer: 'no' });
  let told = 0;
  reminding.subscribe(() => { told += 1; });
  await reminding.turn(true);
  assert.equal(state.save.reminder.on, false);
  assert.equal(reminding.may(), 'no');
  assert.ok(told > 0);
  assert.ok(planned.every((list) => !list.length));

  state.may = 'yes';
  tell('app', 'active');
  await settle();
  assert.equal(reminding.may(), 'yes');
});

test('the steps of yesterday do not silence today', async () => {
  const { reminding, state, ids } = world({ may: 'yes', steps: 9000 });
  state.day = { ...state.day, date: '2026-12-25' };
  await reminding.turn(true);
  assert.equal(ids()[0], '12-26');
});

// ---- the browser

// The web twin looks around when it is loaded: each case gets its own. framed: the sandbox of its frame.
function browser(t, { canShare, share, framed, origin = 'https://example.org' } = {}) {
  const saved = [];
  const set = (name, value) => {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => (before ? Object.defineProperty(globalThis, name, before) : delete globalThis[name]));
  };
  const frame = framed === undefined ? null : { hasAttribute: () => true, sandbox: { contains: (word) => framed.split(' ').includes(word) } };
  set('navigator', { canShare, share });
  set('window', { frameElement: frame });
  set('self', { origin });
  set('location', { protocol: 'https:' });
  set('document', { createElement: () => { const link = { click: () => saved.push(link.download) }; return link; } });
  t.mock.method(URL, 'createObjectURL', () => 'blob:x');
  t.mock.method(URL, 'revokeObjectURL', () => {});
  t.mock.timers.enable({ apis: ['setTimeout'] });
  delete require.cache[require.resolve('../src/phone/index.web.ts')];
  return { phone: require('../src/phone/index.web.ts').phone, saved };
}
const files = [{ name: 'bream-pas.csv', type: 'text/csv', text: 'Jour\n' }, { name: 'a.png', type: 'image/png', base64: 'iVBORw0KGgo=' }];
const failing = (name) => async () => { throw Object.assign(new Error(name), { name }); };

test('in a browser the share sheet takes the files where it can', async (t) => {
  let shared;
  const { phone, saved } = browser(t, { canShare: () => true, share: async (data) => { shared = data.files; } });
  assert.deepEqual(phone.can, { feel: false, share: true, pick: true, remind: false });
  assert.equal(await phone.share(files), true);
  assert.deepEqual(shared.map((file) => `${file.name} ${file.type} ${file.size}`), ['bream-pas.csv text/csv 5', 'a.png image/png 8']);
  assert.deepEqual(saved, []);
});

test('a share sheet that is closed sends nothing, one that is refused gives way to a download', async (t) => {
  await t.test('closed', async (t) => {
    const { phone, saved } = browser(t, { canShare: () => true, share: failing('AbortError') });
    assert.equal(await phone.share(files), false);
    assert.deepEqual(saved, []);
  });
  await t.test('refused', async (t) => {
    t.mock.method(console, 'warn', () => {});
    const { phone, saved } = browser(t, { canShare: () => true, share: failing('NotAllowedError') });
    assert.equal(await phone.share(files), true);
    assert.deepEqual(saved, ['bream-pas.csv', 'a.png']);
  });
  await t.test('none', async (t) => {
    const { phone, saved } = browser(t);
    assert.equal(phone.can.share, true);
    assert.equal(await phone.share(files), true);
    assert.deepEqual(saved, ['bream-pas.csv', 'a.png']);
  });
});

test('in a walled frame that may neither share nor save, sharing cannot be done', async (t) => {
  for (const [what, around] of [['a sandbox without downloads', { framed: 'allow-scripts allow-same-origin' }], ['a frame cut off from its site', { origin: 'null' }]]) {
    await t.test(what, async (t) => {
      const { phone, saved } = browser(t, { canShare: () => false, ...around });
      assert.equal(phone.can.share, false);
      assert.equal(await phone.share(files), false);
      assert.deepEqual(saved, []);
    });
  }
  await t.test('a sandbox that lets downloads through', async (t) => {
    assert.equal(browser(t, { framed: 'allow-scripts allow-downloads' }).phone.can.share, true);
  });
});
