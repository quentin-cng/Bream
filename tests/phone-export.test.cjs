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

const { exportFiles, gpxFile, gpxOf, stepsCsv, walksCsv } = require('../src/export.ts');
const { fresh } = require('../src/keep/save.ts');

const day = (date, more = {}) => ({ date, steps: null, metres: null, floors: null, minutes: null, kcal: null, ...more });
const HEAD = '\ufeffJour,Pas,Distance (m),Étages,Minutes d’activité,Énergie (kcal)';

test('a day with nothing to be seen is an empty line and never a 0, a 0 stays one', () => {
  const csv = stepsCsv([
    day('2026-12-01'),
    day('2026-12-02', { steps: 6240, metres: 4200, floors: 3, minutes: 41, kcal: 230 }),
    day('2026-12-03'),
    day('2026-12-04', { steps: 0 }),
  ]);
  assert.equal(csv, `${HEAD}\n2026-12-02,6240,4200,3,41,230\n2026-12-03,,,,,\n2026-12-04,0,,,,\n`);
});

test('with nothing at all there is the header and no line', () => {
  assert.equal(stepsCsv([day('2026-12-01'), day('2026-12-02')]), `${HEAD}\n`);
});

test('all files: every day from the first one Health can read, and what the app keeps', async () => {
  const asked = [];
  const source = { days: async (from, to) => { asked.push(`${from} ${to}`); return [day('2024-05-01', { steps: 100, metres: 70 })]; } };
  const save = { ...fresh('2026-12-26'), name: 'Camille', island: { bank: 12 } };
  const history = { status: 'asked', begins: '2024-05-01', days: [day('2025-01-01'), day('2026-12-26')], example: false };
  const walk = { id: '1', start: new Date(2026, 11, 25, 8, 5).getTime(), end: 0, seconds: 1270, metres: 1503.4, steps: 2140, kcal: 71, route: [[43.6, -30, 0]], brisk: 12 };
  const [csv, json, marches] = await exportFiles(history, source, save, [walk], Date.UTC(2026, 11, 26, 8));
  assert.deepEqual([marches.name, marches.type], ['bream-marches.csv', 'text/csv']);
  assert.equal(marches.text, `\ufeffJour,Début,Minutes,Pas,Distance (m),Énergie (kcal),Marche rapide (min)\n2026-12-25,08:05,21,2140,1503,71,12\n`);
  assert.deepEqual(asked, ['2024-05-01 2026-12-26']);
  assert.deepEqual([csv.name, csv.type, json.name, json.type], ['bream-pas.csv', 'text/csv', 'bream.json', 'application/json']);
  assert.equal(csv.text, `${HEAD}\n2024-05-01,100,70,,,\n`);
  assert.deepEqual(JSON.parse(json.text), { exported: '2026-12-26T08:00:00.000Z', save });
  const [, made] = await exportFiles({ ...history, example: true }, source, save, [], 0);
  assert.equal(JSON.parse(made.text).example, true, 'made-up days say so');
});

test('when Health cannot be asked, what is kept of it goes out', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const source = { days: async () => { throw new Error('locked'); } };
  const history = { status: 'asked', begins: null, days: [day('2026-12-26', { steps: 5 })], example: false };
  const [csv] = await exportFiles(history, source, fresh('2026-12-26'), [], 0);
  assert.equal(csv.text, `${HEAD}\n2026-12-26,5,,,,\n`);
});

test('before Health is linked nothing is asked of it, and there is nothing to write', async () => {
  const source = { days: async () => assert.fail('not linked') };
  const history = { status: 'new', begins: null, days: [day('2026-12-26')], example: true };
  const [csv] = await exportFiles(history, source, fresh('2026-12-26'), [], 0);
  assert.equal(csv.text, `${HEAD}\n`);
});

test('walks: the oldest first, and what nobody measured stays empty and is never a 0', () => {
  const walk = (day, more) => ({ start: new Date(2026, 11, day, 18, 0).getTime(), seconds: 90, metres: 0, steps: null, kcal: null, ...more });
  const lines = walksCsv([walk(26, { steps: 0 }), walk(24), walk(25, { metres: 120, brisk: 0 })]).split('\n').slice(1, -1);
  assert.deepEqual(lines, ['2026-12-24,18:00,1,,,,', '2026-12-25,18:00,1,,120,,0', '2026-12-26,18:00,1,0,0,,']);
});

const START = Date.UTC(2026, 11, 25, 7, 5);
const way = [[43.6, -30, 0], [43.6012345678, -29.9991, 90]];
const walkOf = (more) => ({ id: '1', start: START, end: START + 1200_000, seconds: 1200, metres: 800, steps: 1100, kcal: 40, route: way, ...more });

test('the way of a walk as GPX: its name and start, one track, the time of each point', () => {
  assert.equal(gpxOf(walkOf(), 'Marche du matin'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Bream" xmlns="http://www.topografix.com/GPX/1/1">',
    '<metadata><name>Marche du matin</name><time>2026-12-25T07:05:00.000Z</time></metadata>',
    '<trk><name>Marche du matin</name><trkseg>',
    '<trkpt lat="43.600000" lon="-30.000000"><time>2026-12-25T07:05:00.000Z</time></trkpt>',
    '<trkpt lat="43.601235" lon="-29.999100"><time>2026-12-25T07:06:30.000Z</time></trkpt>',
    '</trkseg></trk>',
    '</gpx>',
    '',
  ].join('\n'));
});

test('a walk that rested keeps no times for its points, and a name cannot break the file', () => {
  const gpx = gpxOf(walkOf({ end: START + 1500_000 }), 'Léa & <moi> "là" d’\'ici');
  assert.equal(gpx.match(/<time>/g).length, 1, 'the start alone');
  assert.equal(gpx.match(/<trkpt [^>]*><\/trkpt>/g).length, 2);
  assert.ok(gpx.includes('<name>Léa &#38; &#60;moi&#62; &#34;là&#34; d’&#39;ici</name>'), gpx);
});

test('the GPX file is named after the day and the hour of the walk', () => {
  const file = gpxFile(walkOf({ start: new Date(2026, 11, 25, 8, 5).getTime() }), 'Marche du matin');
  assert.deepEqual([file.name, file.type], ['bream-marche-2026-12-25-0805.gpx', 'application/gpx+xml']);
});
