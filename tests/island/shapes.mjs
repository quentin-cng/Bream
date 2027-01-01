#!/usr/bin/env node
// Draws the land for the islands a player can build and says which fail:   node tests/island/shapes.mjs [--more]
// None may throw, and every one has rock under it: a save whose land cannot be drawn would lock the player out. On the 19 places in the middle
// every set that hangs together is drawn, each time. All 31 have far too many: of those as many again are grown by chance, always the same ones
// (--more: ten times as many), and the full island. An island that comes apart can be drawn too, for an old save or the film: of those a tenth as
// many, on all the places there are. They are shared out over the processor's cores but two.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const here = path.dirname(fileURLToPath(import.meta.url));
const places = [];
for (const wide of [[0, 1], [2]]) for (let sum = 0; sum <= 12; sum += 1) for (let x = 0; x <= sum; x += 1) if (wide.includes(Math.abs(2 * x - sum))) places.push({ x, y: sum - x });
const MIDDLE = 19;
const cellsOf = (set) => (Array.isArray(set) ? set.map(([x, y]) => ({ x, y })) : places.filter((_, i) => set & (1 << i)));

// Each worker: draws the land of the sets it is given.
async function check(sets) {
  await import(path.join(here, '../../modules/bream-island/game/land.js'));
  const { Land } = globalThis;
  const { lawn, parts } = JSON.parse(fs.readFileSync(path.join(here, '../../docs/design/2026-12-25-island/kit/kit.json'), 'utf8'));
  const nothing = new Proxy({}, { get: () => () => {}, set: () => true });
  Land.prepare({ lawn: { ...lawn, width: 9, height: 9 }, parts: parts.map((part) => ({ ...part, width: 9, height: 9 })) }, () => ({ image: null, ctx: nothing }));

  let slowest = 0;
  const failed = [];
  for (const set of sets) {
    const cells = cellsOf(set);
    const start = performance.now();
    try {
      const form = Land.shape(cells);
      const { left, right, front, tip } = form.bounds;
      if (![left, right, front, tip].every(Number.isFinite) || tip < front + 0.2 || !cells.every(({ x, y }) => form.depth(x - y, x + y) > 0.5)) throw new Error('land missing');
      const strands = Land.ways(cells.map((cell) => ({ ...cell, way: [0, 0.35] })));
      const { earth, stones } = Land.paving(strands, form);
      if (![...earth, ...stones].every(({ x, y }) => form.inside(x, y) > 0)) throw new Error('a way leaves the land');
      Land.wild(form, cells, strands); Land.loose(form);
      if (Array.isArray(set)) {
        for (const grown of [0.02, 0.5]) Land.shape(cells.map((cell, i) => (i ? cell : { ...cell, grown })));
      } else if (![-0.3, 0, 0.3].every((dx) => Number.isFinite(form.under((left + right) / 2 + dx)))) throw new Error('no rock in the middle');
    } catch (error) { failed.push({ set, message: error.message }); }
    slowest = Math.max(slowest, performance.now() - start);
  }
  return { slowest, failed };
}

async function all() {
  const beside = places.map((a) => places.reduce((mask, b, i) => mask | (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1 ? 1 << i : 0), 0));
  const together = (set) => {
    let seen = set & -set;
    for (let grew = true; grew;) { grew = false; beside.forEach((near, i) => { if (seen & (1 << i) && near & set & ~seen) { seen |= near & set; grew = true; } }); }
    return seen === set;
  };
  const sets = [];
  for (let set = 1; set < 1 << MIDDLE; set += 1) if (together(set)) sets.push(set);
  const grown = new Set([2 ** places.length - 1]);
  let seed = 7;
  const luck = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return Math.floor((seed / 0x80000000) * n); };
  const most = sets.length * (process.argv.includes('--more') ? 10 : 1);
  while (grown.size < most) {
    let set = 1 << luck(places.length);
    for (let left = luck(places.length - 1); left > 0; left -= 1) {
      const free = places.flatMap((_, i) => (!(set & (1 << i)) && beside[i] & set ? [i] : []));
      set |= 1 << free[luck(free.length)];
    }
    if (set >> MIDDLE) grown.add(set);
  }
  // Any places at all; and the whole island with some taken out of it.
  const wide = [];
  for (let sum = 0; sum <= 12; sum += 1) for (let x = 0; x <= sum; x += 1) if (Math.abs(2 * x - sum) <= 3) wide.push([x, sum - x]);
  const apart = [];
  while (apart.length < most / 10) {
    const some = (1 + luck(9)) / 10;
    const set = wide.filter(() => luck(1000) < some * 1000);
    if (set.length) apart.push(set);
  }
  sets.push(...grown, ...apart);

  const cores = Math.max(1, os.availableParallelism() - 2);
  const done = await Promise.all(Array.from({ length: cores }, (_, n) => new Promise((resolve, reject) => {
    // Every worker takes every so many-th set, so that each gets small and large ones.
    const worker = new Worker(new URL(import.meta.url), { workerData: sets.filter((_, i) => i % cores === n) });
    worker.on('message', resolve);
    worker.on('error', reject);
    worker.on('exit', (code) => reject(new Error(`a worker stopped with ${code}`))); // does nothing once it has answered
  })));
  const failed = done.flatMap((one) => one.failed).sort((a, b) => a.set - b.set);
  const slowest = Math.max(...done.map((one) => one.slowest));
  for (const { set, message } of failed.slice(0, 10)) console.log(`${cellsOf(set).map(({ x, y }) => `${x},${y}`).join(' ')}: ${message}`);
  console.log(`${sets.length} islands, ${failed.length} fail; the slowest took ${slowest.toFixed(0)} ms`);
  process.exit(failed.length ? 1 : 0);
}

if (isMainThread) await all(); else parentPort.postMessage(await check(workerData));
