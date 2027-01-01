#!/usr/bin/env node
// Makes the picture of the island as everybody’s begins, which the app shows before the living one is there:   node tools/studio/first-island.mjs
// To be run whenever the land, its first three drawings or who lives there look different. It is the very picture that the game gives the app of an
// island, so the living one comes exactly over it (tests/app/start.json). Needs Chrome, like the tests. Writes assets/app/first-island.webp,
// src/game/firstIsland.ts and the picture of the widget for iPhone.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const tests = path.join(root, 'tests/island');
const held = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-first-'));

// The page sends it here.
let came = null;
const server = http.createServer((ask, answer) => {
  let body = '';
  ask.on('data', (part) => { body += part; }).on('end', () => { came = JSON.parse(body); answer.end(); });
});
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const send = `(async () => {
  const { uri, w, h, evening, lies } = lastOf('picture');
  const image = Object.assign(new Image(), { src: uri });
  await image.decode();
  const as = (wide, type, quality) => {
    const [c, g] = make(wide, Math.round((h * wide) / w));
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, 0, 0, c.width, c.height);
    return c.toDataURL(type, quality).split(',')[1];
  };
  await fetch('http://127.0.0.1:${server.address().port}', { method: 'POST', mode: 'no-cors', body: JSON.stringify({ w, h, evening, lies, webp: as(w, 'image/webp', 0.9), png: as(480, 'image/png') }) });
  return 'sent';
})()`;
const script = path.join(held, 'first.json');
fs.writeFileSync(script, JSON.stringify([
  ...['noon.js', 'shell.js', 'app.js'].map((file) => ({ first: fs.readFileSync(path.join(tests, file), 'utf8') })),
  { until: 'greeted === 1' }, { wait: 800 },
  { eval: 'sent.clear(); sendPicture(false, () => true).then(() => 1)' }, { until: "lastOf('picture') && !lastOf('picture').evening" },
  { eval: send, expect: 'sent' },
]));
const said = await new Promise((done) => execFile(process.execPath, [path.join(import.meta.dirname, 'page.mjs'), path.join(root, 'modules/bream-island/game'), script, held, '--fast'], { maxBuffer: 1 << 26 }, (_, out, err) => done(`${out}${err}`)));
server.close();
fs.rmSync(held, { recursive: true });
if (!came) { console.error(`no picture came\n${said}`); process.exit(1); }

const { w, h, evening, lies, webp, png } = came;
fs.writeFileSync(path.join(root, 'assets/app/first-island.webp'), Buffer.from(webp, 'base64'));
fs.writeFileSync(path.join(root, 'ios/BreamWidget/Assets.xcassets/first-island.imageset/first-island.png'), Buffer.from(png, 'base64'));
const at = Object.entries(lies).map(([name, value]) => `${name}: ${Number(value.toFixed(3))}`).join(', ');
fs.writeFileSync(path.join(root, 'src/game/firstIsland.ts'), `// Every island begins like this. Written by tools/studio/first-island.mjs, with the picture.
import type { ImageSourcePropType } from 'react-native';

export const FIRST_ISLAND = {
  source: require('../../assets/app/first-island.webp') as ImageSourcePropType,
  w: ${w}, h: ${h}, evening: ${evening}, lies: { ${at} },
};
`);
console.log(`${w} × ${h}, lies at ${at}`);
