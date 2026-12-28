// The widgets and the card of a walk: what the app writes into today.json (src/rules/widget.ts), what an address may do (src/shell/address.ts),
// the card's struct, which the app and the widget must share, and the day as the widget shows it (ios/BreamWidget/Day.swift), compiled with
// this Mac's Swift and asked; that one is skipped where there is none.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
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

globalThis.window = globalThis; // pieces.js is a script of the island's page

// Where one is, and what an outside address could reach, stood in for.
let started = null;
const phase = { now: 'none' };
const shell = { state: { over: null }, calls: [], get() { return this.state; }, enter() { this.calls.push('enter'); }, walk(on) { this.calls.push(`walk ${on}`); }, go(place) { this.calls.push(`go ${place}`); } };
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (request === 'react-native') return { Platform: { OS: 'ios' }, Linking: { addEventListener() {}, getInitialURL: async () => null } };
  if (request === '../keep' && parent.filename.endsWith('address.ts')) return { keep: { get: () => ({ hello: started }) } };
  if (request === '../walk/here') return { walker: { get: () => ({ phase: phase.now }) } };
  if (request === './state') return { shell };
  return load.call(this, request, parent, ...rest);
};

const { words } = require('../src/words.ts');
const { todayOf } = require('../src/rules/widget.ts');
const { open } = require('../src/shell/address.ts');
require('../modules/bream-island/game/pieces.js');

const PRICES = Object.fromEntries(globalThis.PIECES.map(({ id, steps }) => [id, steps]));
const told = { widget: words.widget, gentle: words.home.gentle, name: words.home.pill.name };
const day = (date, steps) => ({ date, steps, metres: null, floors: null, minutes: null, kcal: null });
const island = (pieces, more = {}) => ({ pieces, bank: 0, linked: true, evening: false, book: { since: 0, counted: 4000 }, ...more });
const bakery = { id: 'boulangerie', x: 0, y: 0, paint: 1000, order: 1 };
const asked = (more = {}) => ({
  now: 1234, history: { status: 'asked', at: 1, days: [day('2026-12-25', 5000), day('2026-12-26', 6240)] }, goals: [{ from: '2026-12-01', steps: 8000 }],
  gentle: false, island: island([bakery]), total: 4500, prices: PRICES, words: told, ...more,
});

test('today.json says the steps, the goal and what is painted, as the first screen does', () => {
  const today = todayOf(asked());
  assert.deepEqual({ ...today, words: undefined }, {
    v: 1, day: '2026-12-26', at: 1234, steps: 6240, goal: 8000, gentle: false, evening: false, words: undefined,
    // 500 steps wait for the island: they are on their way into the drawing.
    drawing: { id: 'boulangerie', name: 'La boulangerie', price: PRICES.boulangerie, missing: PRICES.boulangerie - 1500 },
  });
  assert.equal(today.words.sentence, words.home.gentle(6240 / 8000));
  assert.equal(today.words.fresh, words.home.gentle(0));
  assert.equal(today.words.still, 'encore {n}\u00a0pas');
});

test('nothing linked: no steps and no 0, and one sentence', () => {
  const today = todayOf(asked({ history: { status: 'new', at: null, days: [day('2026-12-26', null)] }, island: null, total: null }));
  assert.equal(today.steps, null);
  assert.equal(today.words.none, 'Relie Apple Santé dans Bream.');
  const empty = todayOf(asked({ history: { status: 'asked', at: 1, days: [day('2026-12-26', null)] } }));
  assert.equal(empty.steps, null);
  assert.equal(empty.words.none, words.widget.nothing);
});

test('gentle mode is told, with the app’s own sentence', () => {
  const today = todayOf(asked({ gentle: true }));
  assert.equal(today.gentle, true);
  assert.equal(today.words.sentence, 'Tu y es presque');
});

test('no goal', () => {
  const today = todayOf(asked({ goals: [] }));
  assert.equal(today.goal, null);
  assert.equal(today.steps, 6240);
});

test('nothing to paint', () => {
  assert.equal(todayOf(asked({ island: island([{ ...bakery, paint: PRICES.boulangerie }]) })).drawing, null);
  assert.equal(todayOf(asked({ island: null, total: null })).drawing, null);
});

test('a new day is empty, and yesterday’s number is not under it', () => {
  const today = todayOf(asked({ history: { status: 'asked', at: 1, days: [day('2026-12-26', 6240), day('2026-12-27', null)] } }));
  assert.equal(today.day, '2026-12-27');
  assert.equal(today.steps, 0);
});

test('nothing is written before Health has answered: what was told last holds', () => {
  for (const history of [{ status: 'waiting', at: null }, { status: 'error', at: null }, { status: 'asked', at: null }]) {
    assert.equal(todayOf(asked({ history: { ...history, days: [day('2026-12-26', null)] } })), null);
  }
});

test('an address shows a place and nothing else', () => {
  const say = (url) => { shell.calls = []; open(url); return shell.calls; };
  assert.deepEqual(say('bream://ile'), []); // the first start is not passed by
  started = '2026-12-26';
  assert.deepEqual(say('bream://ile'), ['enter']);
  assert.deepEqual(say('bream://accueil'), ['go home']);
  assert.deepEqual(say('bream://marche'), ['go home']); // no walk goes: none is begun
  phase.now = 'on';
  assert.deepEqual(say('bream://marche'), ['walk true']);
  for (const url of ['bream://marche/terminer', 'bream://effacer', 'https://example.org/?bream://ile']) assert.deepEqual(say(url), []);
  shell.state.over = {}; // a walk that has ended and is not kept yet stays
  assert.deepEqual(say('bream://accueil'), []);
  shell.state.over = null;
});

test('the app and the widget share the card’s struct', () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  assert.equal(read('modules/bream-walk/ios/BreamWalkAttributes.swift'), read('ios/BreamWidget/BreamWalkAttributes.swift'));
});

const MAIN = `
import Foundation

var out: [String: Any] = [:]
let words = ["sentence": "Tu y es presque", "fresh": "La journée est à toi", "still": "encore {n} pas", "ending": "se termine",
             "short": "{name} : {n}", "at": "à {t}"]
func today(_ steps: Int?, _ missing: Int = 1800, gentle: Bool = false) -> Today {
  Today(v: 1, day: "2026-12-26", at: 50_000_000, steps: steps, goal: 8000, gentle: gentle, evening: false,
        drawing: .init(id: "boulangerie", name: "La boulangerie", price: 5000, missing: missing), words: words)
}
func say(_ face: Face) -> [String: Any] {
  ["linked": face.linked, "steps": face.steps as Any? ?? NSNull(), "missing": face.missing as Any? ?? NSNull(),
   "from": face.from.map { $0.timeIntervalSince1970 * 1000 } as Any? ?? NSNull(), "left": face.left, "short": face.short as Any? ?? NSNull(), "sentence": face.sentence]
}
let day = "2026-12-26"
out["written"] = say(Face(today(6240), day: day))
out["more"] = say(Face(today(6240), day: day, answer: .steps(6540)))
out["less"] = say(Face(today(6240), day: day, answer: .steps(6000)))
out["done"] = say(Face(today(6240, 200), day: day, answer: .steps(9000)))
out["locked"] = say(Face(today(6240), day: day, answer: .locked))
out["lockedLater"] = say(Face(today(6240), day: day, seen: Seen(day: day, steps: 7000, at: 60_000_000), answer: .locked))
out["midnight"] = say(Face(today(6240), day: "2026-12-27", seen: Seen(day: day, steps: 7000, at: 60_000_000)))
out["morning"] = say(Face(today(6240), day: "2026-12-27", answer: .steps(300)))
out["asleep"] = say(Face(today(6240), day: "2026-12-27", answer: .locked))
out["unlinked"] = say(Face(today(nil), day: day, answer: .steps(400)))
out["numbers"] = [Numbers.whole(6240), Numbers.whole(1_234_567), Numbers.whole(nil), Numbers.compact(840), Numbers.compact(6240), Numbers.compact(8000),
                  Numbers.compact(12_900), Numbers.far(847), Numbers.far(912.4), Numbers.far(1000), Numbers.time(751), Numbers.time(3723)]
var utc = Calendar(identifier: .gregorian)
utc.timeZone = TimeZone(identifier: "UTC")!
out["at"] = Numbers.at(Date(timeIntervalSince1970: 14 * 3600 + 5 * 60), words, calendar: utc)
print(String(data: try! JSONSerialization.data(withJSONObject: out), encoding: .utf8)!)
`;

const swiftc = spawnSync('xcrun', ['--find', 'swiftc'], { encoding: 'utf8' }).status === 0;

test('the widget’s day', { skip: !swiftc && 'no Swift on this machine' }, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-widget-'));
  try {
    const main = path.join(folder, 'main.swift');
    fs.writeFileSync(main, MAIN);
    execFileSync('xcrun', ['swiftc', path.join(__dirname, '../ios/BreamWidget/Day.swift'), main, '-o', path.join(folder, 'day')]);
    const out = JSON.parse(execFileSync(path.join(folder, 'day'), { encoding: 'utf8' }));
    const of = (name) => [out[name].steps, out[name].missing];
    assert.deepEqual(of('written'), [6240, 1800]);
    assert.deepEqual(of('more'), [6540, 1500]); // what the widget read more has gone into the drawing
    assert.deepEqual(of('less'), [6240, 1800]); // a walk of the app is ahead of Health
    assert.deepEqual([out.done.missing, out.done.left, out.done.short], [0, 'se termine', 'La boulangerie : se termine']);
    assert.deepEqual([out.locked.steps, out.locked.from, out.written.from], [6240, 50_000_000, null]);
    assert.deepEqual([out.lockedLater.steps, out.lockedLater.from], [7000, 60_000_000]);
    assert.deepEqual([...of('midnight'), out.midnight.sentence], [null, 1800, 'La journée est à toi']);
    assert.deepEqual(of('morning'), [300, 1500]);
    assert.deepEqual([out.asleep.steps, out.asleep.from], [null, null]);
    assert.deepEqual([out.unlinked.linked, out.unlinked.steps], [false, null]);
    assert.equal(out.written.left, 'encore 1\u00a0800 pas');
    assert.deepEqual(out.numbers, ['6\u00a0240', '1\u00a0234\u00a0567', '–', '840', '6,2k', '8k', '12k', '840\u00a0m', '910\u00a0m', '1,0\u00a0km', '12:31', '1:02:03']);
    assert.equal(out.at, 'à 14:05');
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
