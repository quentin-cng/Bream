#!/usr/bin/env node
// Writes down which pictures each island has of its own, in modules/bream-island/game/assets/isles.js:   node tools/studio/isles.mjs
// To be run whenever a picture came into a folder assets/<island>/ or left it. With --looks it also makes assets/isle-<island>.webp anew: the island
// with all its drawings, as « Tes îles » shows it before one has been there (needs Chrome, like the tests).
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const assets = path.resolve(import.meta.dirname, '../../modules/bream-island/game/assets');
const measures = path.join(import.meta.dirname, 'measured'); // one file for each island
const folders = fs.readdirSync(assets, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();
const art = Object.fromEntries(folders.map((isle) => [isle, fs.readdirSync(path.join(assets, isle)).filter((file) => file.endsWith('.webp')).map((file) => file.slice(0, -5)).sort()]));
const measured = Object.fromEntries(folders.map((isle) => [isle, path.join(measures, `${isle}.json`)]).filter(([, file]) => fs.existsSync(file)).map(([isle, file]) => [isle, JSON.parse(fs.readFileSync(file, 'utf8'))]));
fs.writeFileSync(path.join(assets, 'isles.js'), `// Written by tools/studio/isles.mjs.\nwindow.ISLE_ART = ${JSON.stringify(art)};\n// What was measured in the drawings, the folk and the land of each, as in manifest.js: tools/studio/isle-assets.mjs wrote it beside them.\nwindow.ISLE_ASSETS = ${JSON.stringify(measured)};\n`);
for (const [isle, names] of Object.entries(art)) console.log(`${isle}: ${names.length} pictures`);

if (process.argv.includes('--looks')) {
  const game = path.join(assets, '..');
  const tests = path.resolve(import.meta.dirname, '../../tests/island');
  const held = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-looks-'));
  const places = [[0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2], [2, 1], [1, 2], [2, 2], [3, 1]];
  // The page sends them here.
  const came = {};
  const server = http.createServer((ask, answer) => {
    let body = '';
    ask.on('data', (part) => { body += part; }).on('end', () => { came[ask.url.slice(1)] = body; answer.end(); });
  });
  await new Promise((go) => server.listen(0, '127.0.0.1', go));
  const { port } = server.address();
  const look = (isle) => `(async () => {
    // What is only there comes first, as large as it becomes; then the home, the trees, the water, and the tallest of the rest.
    ready['${isle}'] ?? await closet('${isle}');
    const best = (id) => id === 'house' ? 'maison-3' : KIND[id + '-3']?.isle === '${isle}' ? id + '-3' : id;
    const worth = ({ id, isle }) => (isle ? 0 : ['house', 'grove', 'pond'].includes(id) ? 1 : 2);
    const mine = window.HAND('${isle}').sort((a, b) => worth(a) - worth(b) || KIND[b.id].box[3] - KIND[a.id].box[3]).slice(0, 10).map(({ id }) => ({ id: best(id) })).sort((a, b) => KIND[b.id].box[3] - KIND[a.id].box[3]);
    const stands = '${isle}' === 'home' ? ['maison-3', 'grove', 'moulin', 'pond', 'verger', 'garden', 'fontaine', 'serre', 'kiosque', 'prairie'] : mine.map((one) => one.id);
    begin({ ...fresh(), isle: '${isle}', seen: true, order: 40, pieces: painted(stands.slice(0, 10).map((id, i) => [id, ...${JSON.stringify(places)}[i]])) });
    await new Promise((go) => setTimeout(go, 1500)); // who lives there is at home
    await fetch('http://127.0.0.1:${port}/${isle}', { method: 'POST', mode: 'no-cors', body: sightNow().toDataURL('image/webp', 0.86) });
    return 'sent';
  })()`;
  const names = ['home', ...folders];
  for (const isle of names) if (!fs.existsSync(path.join(assets, `isle-${isle}.webp`))) fs.copyFileSync(path.join(assets, 'icon-steps.webp'), path.join(assets, `isle-${isle}.webp`)); // the page waits for it
  const script = path.join(held, 'looks.json');
  fs.writeFileSync(script, JSON.stringify([{ first: fs.readFileSync(path.join(tests, 'noon.js'), 'utf8') }, { first: fs.readFileSync(path.join(tests, 'shell.js'), 'utf8') }, { first: fs.readFileSync(path.join(tests, 'app.js'), 'utf8') }, { until: 'greeted === 1' },
    ...names.map((isle) => ({ eval: look(isle), expect: 'sent' }))]));
  const said = await new Promise((done) => execFile(process.execPath, [path.join(import.meta.dirname, 'page.mjs'), game, script, held, '--fast'], { maxBuffer: 1 << 26 }, (_, out, err) => done(`${out}${err}`)));
  server.close();
  for (const isle of names) {
    const [, image] = (came[isle] ?? '').match(/^data:image\/webp;base64,(.+)$/) ?? [];
    if (!image) { console.error(`no picture of ${isle}\n${said}`); process.exitCode = 1; continue; }
    fs.writeFileSync(path.join(assets, `isle-${isle}.webp`), Buffer.from(image, 'base64'));
    console.log(`isle-${isle}.webp: ${(fs.statSync(path.join(assets, `isle-${isle}.webp`)).size / 1024).toFixed(0)} KB`);
  }
  fs.rmSync(held, { recursive: true });
}
