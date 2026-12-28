#!/usr/bin/env node
// Every way through the app in a browser, three at a time:   node tests/app/all.mjs [--safari] [names…]
// It plays what tools/studio/web.mjs has built (run that first), from a copy, so that a new build may go on meanwhile. phone.json is not for
// a browser: tools/studio/phone.mjs plays it. Pictures and logs land in tools/studio/out/app-test/ (or app-test-safari). One line for each;
// exit 1 if one failed.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = import.meta.dirname;
const repo = path.join(here, '../..');
const args = process.argv.slice(2);
const safari = args.includes('--safari');
const named = args.filter((one) => !one.startsWith('--'));
const out = path.join(repo, 'tools/studio/out', safari ? 'app-test-safari' : 'app-test');
const built = path.join(repo, 'tools/studio/out/web');
if (!fs.existsSync(path.join(built, 'index.html'))) { console.error('build it first: node tools/studio/web.mjs'); process.exit(2); }

const all = fs.readdirSync(here).filter((file) => file.endsWith('.json') && file !== 'phone.json').map((file) => file.slice(0, -5));
const strange = [...named.filter((name) => !all.includes(name)), ...args.filter((one) => one.startsWith('--') && one !== '--safari')];
if (strange.length) { console.error(`no such test: ${strange.join(', ')}`); process.exit(2); }

fs.mkdirSync(out, { recursive: true });
const web = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-app-'));
fs.cpSync(built, web, { recursive: true });
let failed = 0;
const play = (name) => new Promise((done) => {
  const line = [path.join(repo, 'tools/studio/page.mjs'), web, path.join(here, `${name}.json`), path.join(out, name), ...(safari ? ['--safari'] : [])];
  const from = Date.now();
  execFile(process.execPath, line, { cwd: repo, maxBuffer: 1 << 28 }, (error, stdout, stderr) => {
    const text = `${stdout}${stderr}`;
    fs.writeFileSync(path.join(out, `${name}.log`), text);
    if (error) failed += 1;
    const lines = text.trim().split('\n');
    const wrong = lines.filter((one) => one.startsWith('wrong')).slice(0, 3).map((one) => `\n     ${one.slice(0, 260)}`).join('');
    console.log(`${error ? 'FAILED' : 'ok'}  ${name} (${Math.round((Date.now() - from) / 1000)} s)${error ? `: ${lines.at(-1)}${wrong}` : ''}`);
    done();
  });
});
const queue = named.length ? named : all;
const many = queue.length;
await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await play(queue.shift()); }));
fs.rmSync(web, { recursive: true, force: true });
console.log(failed ? `${failed} of ${many} FAILED (logs: ${path.relative(process.cwd(), out)})` : `ALL ${many} OK`);
process.exit(failed ? 1 : 0);
