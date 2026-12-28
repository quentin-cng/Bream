#!/usr/bin/env node
// Every test of the island's page, four at a time, about a minute:   node tests/island/all.mjs [--safari] [names…]
// The scripts beside this file played on the phone-sized page by tools/studio/page.mjs, then the shapes of the land and a computer's mouse
// (those two only without --safari), and alone at the end, so that nothing else takes the processor, the speed. Pictures and logs land in
// tools/studio/out/play-test/ (or play-test-safari). One line for each; exit 1 if one failed.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const repo = path.join(here, '../..');
const args = process.argv.slice(2);
const safari = args.includes('--safari');
const named = args.filter((one) => !one.startsWith('--'));
const out = path.join(repo, 'tools/studio/out', safari ? 'play-test-safari' : 'play-test');
fs.mkdirSync(out, { recursive: true });

const pages = fs.readdirSync(here).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5));
const others = safari ? [] : ['shapes', 'desktop'];
const strange = [...named.filter((name) => ![...pages, ...others].includes(name)), ...args.filter((one) => one.startsWith('--') && one !== '--safari')];
if (strange.length) { console.error(`no such test${safari ? ' with --safari' : ''}: ${strange.join(', ')}`); process.exit(2); }
const wanted = [...pages, ...others].filter((name) => !named.length || named.includes(name));
let failed = 0;
const play = (name) => new Promise((done) => {
  const line = others.includes(name) ? [path.join(here, `${name}.mjs`), out]
    : [path.join(repo, 'tools/studio/page.mjs'), path.join(repo, 'modules/bream-island/game'), path.join(here, `${name}.json`), path.join(out, 'pictures'), '--fast', ...(safari ? ['--safari'] : [])];
  execFile(process.execPath, line, { cwd: repo, maxBuffer: 1 << 26 }, (error, stdout, stderr) => {
    const text = `${stdout}${stderr}`;
    fs.writeFileSync(path.join(out, `${name}.log`), text);
    if (error) failed += 1;
    const lines = text.trim().split('\n');
    console.log(`${error ? 'FAILED' : 'ok'}  ${name}${error || others.includes(name) ? `: ${lines.at(-1)}` : ''}`);
    if (name === 'speed') for (const one of lines.filter((l) => l.includes('pictures, half'))) console.log(`     ${one.replace(/^eval .* -> /, '')}`);
    done();
  });
});
const queue = wanted.filter((name) => name !== 'speed');
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await play(queue.shift()); }));
if (wanted.includes('speed')) await play('speed');
console.log(failed ? `${failed} of ${wanted.length} FAILED (logs: ${path.relative(process.cwd(), out) || '.'})` : `ALL ${wanted.length} OK`);
process.exit(failed ? 1 : 0);
