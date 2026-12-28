// A kept walk into Health Connect (src/walk/workout.ts), over a false library.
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

const { writeWalk } = require('../src/walk/workout.ts');
const { createWalks } = require('../src/walk/kept.ts');

const walk = { id: '1000', start: Date.UTC(2026, 8, 22, 10, 0), end: Date.UTC(2026, 8, 22, 10, 25), seconds: 1500, metres: 1800, steps: 2600, kcal: 90, route: [[43.6, -30, 0]] };
const WRITE = { accessType: 'write', recordType: 'ExerciseSession' };

function library({ sdk = 3, granted = [WRITE], answer = [WRITE], keeps = true } = {}) {
  const asked = [];
  const records = new Map();
  return {
    asked, records,
    // What BreamWalkModule.kt does: a record of the same client id takes the place of the one there is, as Health Connect does.
    insert: async (id, title, start, end, segments) => {
      if (keeps) records.set(id, { title, start, end, segments, metadata: { clientRecordId: id } });
    },
    SdkAvailabilityStatus: { SDK_AVAILABLE: 3 },
    getSdkStatus: async () => sdk,
    initialize: async () => true,
    getGrantedPermissions: async () => granted,
    requestPermission: async (wanted) => { asked.push(wanted); granted = answer; return granted; },
    readRecords: async () => ({ records: [...records.values()] }),
  };
}
const never = () => assert.fail('asked');
const write = (health, one, title, ask) => writeWalk(health, health.insert, one, title, ask);

test('a kept walk is a walking session with its times and its name, and nothing else', async () => {
  const health = library();
  assert.equal(await write(health, walk, 'Marche de midi', never), true);
  assert.equal(await write(health, walk, 'Marche de midi', never), true);
  assert.equal(health.records.size, 1);
  const [record] = health.records.values();
  assert.deepEqual(record, { title: 'Marche de midi', start: walk.start, end: walk.end, segments: [], metadata: { clientRecordId: 'bream-walk-1000' } });
});

test('the pauses of a walk go with it, walking and resting in turn, and nothing without a length', async () => {
  const at = (minute) => walk.start + minute * 60_000;
  const parts = async (pauses) => {
    const health = library();
    await write(health, { ...walk, end: at(60), pauses }, 'Marche', never);
    return [...health.records.values()][0].segments.map(([from, to, type]) => [(from - walk.start) / 60_000, (to - walk.start) / 60_000, type]);
  };
  assert.deepEqual(await parts([[at(10), at(50)]]), [[0, 10, 64], [10, 50, 39], [50, 60, 64]]);
  // Paused at once, and taken up again only to end: what has no length is left out.
  assert.deepEqual(await parts([[at(0), at(5)], [at(20), at(60)]]), [[0, 5, 39], [5, 20, 64], [20, 60, 39]]);
});

test('without the leave to write it is asked for once, and « no » writes nothing', async () => {
  const kept = createWalks({ texts: () => [null], write() {}, putAside() {}, erase() {} });
  const health = library({ granted: [], answer: [] });
  assert.equal(await write(health, walk, 'Marche', kept.askHealth), false);
  assert.equal(await write(health, walk, 'Marche', kept.askHealth), false);
  assert.deepEqual(health.asked, [[WRITE]]);
  assert.equal(health.records.size, 0);
  assert.equal(await write(library({ granted: [] }), walk, 'Marche', () => true), true);
});

test('a walk that ends no later than it began is not written, nor anything asked', async () => {
  const health = library({ granted: [] });
  for (const end of [walk.start, walk.start - 3_600_000]) assert.equal(await write(health, { ...walk, end }, 'Marche', never), false);
  assert.deepEqual([health.asked, health.records.size], [[], 0]);
});

test('without Health Connect, or when the walk is not there afterwards, it says no', async () => {
  assert.equal(await write(library({ sdk: 1 }), walk, 'Marche', never), false);
  assert.equal(await write(library({ keeps: false }), walk, 'Marche', never), false);
});
