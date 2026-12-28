// The page on a computer: a phone-sized stage in the middle, a card dragged with a real mouse. page.mjs only touches.
// node tests/island/desktop.mjs [folder for its picture]   (needs Chrome)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const here = path.dirname(fileURLToPath(import.meta.url));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-desk-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${profile}`,
  '--remote-debugging-port=0', '--no-first-run', '--mute-audio', '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let failed = false;
try {
  const host = await new Promise((ok) => chrome.stderr.on('data', (d) => { const m = /ws:\/\/([^/]+)\//.exec(d); if (m) ok(m[1]); }));
  const tabs = await (await fetch(`http://${host}/json/list`)).json();
  const sock = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok) => { sock.onopen = ok; });
  let id = 0;
  const waiting = new Map();
  const errors = [];
  sock.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
    waiting.get(m.id)?.(m.result);
  };
  const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); sock.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `file://${path.join(here, '../../modules/bream-island/game/index.html')}` });
  await sleep(2900); // the opening
  const box = await evaluate('(() => { const r = document.getElementById("game").getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()');
  const card = await evaluate('bream.card(0)');
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x: box[0] + x, y: box[1] + y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const start = [card.x + card.w / 2, card.y + card.h / 2];
  await mouse('mousePressed', ...start);
  for (let i = 1; i <= 10; i++) await mouse('mouseMoved', start[0], start[1] - i * 20);
  await sleep(700);
  const end = await evaluate('bream.place(1, 0)');
  for (let i = 1; i <= 20; i++) await mouse('mouseMoved', start[0] + ((end.x - start[0]) * i) / 20, start[1] - 200 + ((end.y + 70 - start[1] + 200) * i) / 20);
  await mouse('mouseReleased', end.x, end.y + 70);
  await sleep(1200);
  const placed = await evaluate('JSON.stringify(bream.state.pieces.map(p => [p.id, p.x, p.y]))');
  if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], 'desktop.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  failed = errors.length > 0 || !placed.includes('["house",1,0]');
  console.log(`stage ${box.join(' ')}\n${placed}\nerrors ${errors.length}\n${failed ? 'DESKTOP FAILED' : 'DESKTOP OK'}`);
  sock.close();
} finally {
  chrome.kill();
  await new Promise((ok) => chrome.once('exit', ok));
  chrome.stderr.destroy();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
process.exitCode = failed ? 1 : 0;
