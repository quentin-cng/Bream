#!/usr/bin/env node
// Opens a web page as a phone would, touches it with a real finger and takes pictures.
//
//   node tools/studio/page.mjs <folder or index.html> <script.json> <picture folder> [--safari]
//
// The folder is served on a free local port (relative files and fetch work) and opened in a headless Chrome with its own
// throw-away profile: 402 x 874 points, 3 pixels a point, touch on, iPhone user agent, muted. As on a phone, a page
// without a viewport meta tag is laid out wide and shown small. The script is a list of steps; x and y are points:
//
//   {"wait": ms}   {"until": "js"}                 until it is true, 15 s at most (an error counts as not yet)
//   {"tap": [x, y]}   {"hold": [x, y], "ms": 600}
//       instead of [x, y] both take a CSS selector, {"tap": "#menu button"}: the finger goes on the middle of the first element
//       that matches and can be touched there (it has a size, and nothing covers its middle). It is waited for 1.5 s; then the
//       step fails and says what is in the way. {"tap": "=Ton île"} goes by the words that stand on a thing, or its label for
//       those who cannot see. Both look into the page's frames too. {"tap": …, "twice": 180}: once more on the same spot, 180 ms later.
//       A finger is not sooner than a person's: it touches 450 ms after the last touch, or after something new was seen. --fast: at once.
//   {"sees": "words"}                              until they can be read on the screen, 15 s at most; {"sees": [...]}: all of them
//   {"drag":[[x,y],[x,y],...], "hold": 0, "ms": 900, "stop": 500, "picture": "name"}
//       one finger through the points, about 60 moves a second. It stands still for "hold" before it moves (to lift a thing up),
//       waits "stop" at the end, still down, takes the picture (if one is named), then lets go.
//   {"picture": "name"}                            name.png, 3 pixels a point
//   {"strip": "name", "ms": 2000, "frames": 8}     frames over ms, side by side in name.jpg, 1 pixel a point
//   {"eval": "js", "expect": value}                prints the result (a promise is awaited); "expect" may be left out;
//                                                  "@name.js" plays that file, which lies beside the script
//   {"size": [w, h]}                               another screen size
//   {"desk": [w, h]}                               first in the list: a computer's window instead of a phone, with a mouse for a finger
//   {"note": "words"}                              for whoever reads the script; nothing happens
//   {"first": "js"}                                the page starts anew, with this run before its own scripts (in its frames too):
//                                                  no storage, a picture that does not come; "@name.js" here too. Several add up;
//                                                  those at the top of the list are there when the page opens
//
// A step that cannot be done ends the play, with a picture of the screen, wrong-<step>.png.
// At the end: one line per picture, every console error (a file that did not load too) and uncaught exception, and the
// average and slowest frame time while the finger moved (from requestAnimationFrame). Exit 1 after an error, a wrong
// expectation or a step that could not be done (the steps after it are not played); 2 for bad arguments or script.
// Chrome, server and profile are gone afterwards, also after a failure or a kill. A page that asks for something on the internet
// gets it. Chrome is not what an iPhone has: with --safari the same script runs in this Mac's own WebKit, the engine of every
// browser and web view there (safari.swift, compiled by itself). Run it once more like that before anyone is shown the page. What only
// the phone has is still not seen: its memory limit, its speed, its notch. Frame times are this Mac's.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { isDeepStrictEqual, promisify } from 'node:util';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const GAP = process.argv.includes('--fast') ? 0 : 450;
const KINDS = ['wait', 'until', 'sees', 'tap', 'drag', 'hold', 'strip', 'picture', 'eval', 'size', 'desk', 'note', 'first']; // "drag" comes first: it may have a "hold" and a "picture"
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2',
};
// A run that is killed cannot close its browser: a small shell outlives it, then closes Chrome and removes the profile.
const WATCH = 'while kill -0 "$1" 2>/dev/null && kill -0 "$2" 2>/dev/null; do sleep 2; done; kill "$2" 2>/dev/null; sleep 2; kill -9 "$2" 2>/dev/null; find "$3" -delete 2>/dev/null';
const COUNT_FRAMES = `new Promise(go => { const list = window.__frames = []; let last;
  const next = t => { if (window.__frames !== list) return; if (last) list.push(t - last); else go(); last = t; requestAnimationFrame(next); };
  requestAnimationFrame(next); })`;
const READ_FRAMES = '(() => { const list = window.__frames ?? []; window.__frames = null; return list; })()';
// Runs in the page: what matches a selector, or carries some words (the innermost of them), in the page and its frames, with where its middle is.
const LOOK = `wanted => {
  const plain = text => String(text ?? '').replace(/[\\s\\u00a0\\u202f]+/g, ' ').trim();
  const words = wanted.startsWith('=') && plain(wanted.slice(1));
  const rooms = [{ page: document, x: 0, y: 0, reach: () => true }];
  for (const room of rooms) for (const frame of room.page.querySelectorAll('iframe')) {
    let page = null;
    try { page = frame.contentDocument; } catch { /* another site's */ }
    if (!page) continue;
    const box = frame.getBoundingClientRect();
    rooms.push({ page, x: room.x + box.x, y: room.y + box.y, reach: (x, y) => room.reach(x + box.x, y + box.y) && room.page.elementFromPoint(x + box.x, y + box.y) === frame });
  }
  return rooms.flatMap(room => {
    const all = [...room.page.querySelectorAll(words ? 'body *' : wanted)];
    const carries = element => plain(element.getAttribute('aria-label')).includes(words) || (plain(element.textContent).includes(words) && ![...element.children].some(child => plain(child.textContent).includes(words)));
    return (words ? all.filter(element => !['SCRIPT', 'STYLE', 'TITLE'].includes(element.tagName) && carries(element)) : all).map(element => {
      const box = element.getBoundingClientRect();
      return { element, room, box, x: box.x + box.width / 2, y: box.y + box.height / 2, shows: box.width > 0 && box.height > 0 && getComputedStyle(element).visibility === 'visible' };
    });
  });
}`;
// The middle of the first match a finger can reach, else why there is none.
const FIND = `wanted => {
  const name = e => e.localName + (e.id ? '#' + e.id : '') + [...e.classList].slice(0, 3).map(c => '.' + c).join('');
  let why = 'nothing matches', cover;
  for (const { element, room, box, x, y, shows } of (${LOOK})(wanted)) {
    if (!box.width || !box.height) { why = 'it has no size'; continue; }
    if (!shows) { why = 'it is hidden'; continue; }
    const top = room.page.elementFromPoint(x, y), whole = wanted.startsWith('=') ? element.closest('[role=button],[role=tab],[role=switch],[role=link],button,a') ?? element : element;
    if (whole.contains(top)) { if (room.reach(x, y)) return { at: [room.x + x, room.y + y] }; why = 'its frame is covered'; }
    else if (!top) why = 'its middle is off the screen';
    else if (top.contains(whole)) why = 'a touch goes past it (clipped, or pointer-events: none)';
    else cover ??= name(top) + ' covers it';
  }
  return { why: cover ?? why };
}`;
// Whether words can be read on the screen now: seen, not see-through, inside the window.
const SEES = `wanted => (${LOOK})('=' + wanted).some(({ element, room, box, shows }) => {
  const view = room.page.defaultView;
  if (!shows || box.bottom < 2 || box.right < 2 || box.top > view.innerHeight - 2 || box.left > view.innerWidth - 2) return false;
  for (let e = element; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.5) return false;
  return true;
})`;

const pictures = [], errors = [], wrong = [], frames = [];

// Letters that did not come are drawn as others, and no error tells. So every family in use is measured beside what stands there without it.
const STRANGE = `(async () => {
  await Promise.race([document.fonts.ready, new Promise((go) => setTimeout(go, 3000))]);
  const pen = document.createElement('canvas').getContext('2d');
  const wide = (font) => { pen.font = font; return pen.measureText('Marche 1234').width; };
  return [...document.fonts].filter(({ status }) => status !== 'unloaded').map(({ family }) => family.replace(/["']/g, ''))
    .filter((family) => wide('20px "' + family + '", monospace') === wide('20px monospace'));
})()`;
const oneLine = text => String(text).replace(/\s*\n\s*/g, ' | ').slice(0, 300);
const refuse = message => { console.error(`page.mjs: ${message}\nusage: node tools/studio/page.mjs <folder or index.html> <script.json> <picture folder> [--safari]`); process.exit(2); };

function serve(root) {
  const server = http.createServer((req, res) => {
    try {
      let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!file.startsWith(root + path.sep)) throw new Error('outside the folder');
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const body = fs.readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end(); // Chrome asks for a favicon by itself: none is not an error
    }
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

function note({ method, params: p }) {
  const thrown = p.exceptionDetails, entry = p.entry;
  if (method === 'Runtime.exceptionThrown') errors.push(`uncaught: ${thrown.exception?.description ?? thrown.exception?.value ?? thrown.text}`);
  if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(p.type)) errors.push(`console: ${p.args.map(a => a.value ?? a.description ?? a.type).join(' ')}`);
  if (method === 'Log.entryAdded' && entry.level === 'error') errors.push(`browser: ${entry.text} ${entry.url ?? ''}`);
}

// Numbered questions, and the answers that come back with the number.
function talk(name, write) {
  let id = 0;
  const waiting = new Map();
  return {
    send: (method, params = {}) => new Promise((ok, bad) => {
      const key = ++id, late = setTimeout(() => bad(new Error(`${method}: no answer in 30 s (an endless loop or a dialog in the page?)`)), 30000);
      waiting.set(key, ({ error, result }) => { waiting.delete(key); clearTimeout(late); error ? bad(new Error(error.message)) : ok(result); });
      write(JSON.stringify({ id: key, method, params }));
    }),
    hear: message => waiting.get(message.id)?.(message),
    gone: () => { for (const answer of waiting.values()) answer({ error: { message: `${name} is gone` } }); },
  };
}

async function openSafari() {
  const source = path.join(import.meta.dirname, 'safari.swift'), tool = path.join(import.meta.dirname, 'out/safari');
  if (!fs.existsSync(tool) || fs.statSync(tool).mtimeMs < fs.statSync(source).mtimeMs) {
    fs.mkdirSync(path.dirname(tool), { recursive: true });
    await promisify(execFile)('swiftc', ['-O', '-o', `${tool}-${process.pid}`, source]); // its own name first: another run may be doing the same
    fs.renameSync(`${tool}-${process.pid}`, tool);
  }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-page-'));
  const proc = spawn(tool, [], { stdio: ['pipe', 'pipe', 'ignore'] }); // it ends when this line does
  const { send, hear, gone } = talk('WebKit', text => proc.stdin.write(`${text}\n`));
  await new Promise((ok, bad) => {
    proc.once('exit', code => { gone(); bad(new Error(`the WebKit driver stopped (${code})`)); });
    readline.createInterface({ input: proc.stdout }).on('line', line => {
      const message = JSON.parse(line);
      if (message.ready) ok();
      else if (message.note) errors.push(message.note);
      else hear(message);
    });
  });
  const close = async () => {
    if (proc.exitCode === null && proc.signalCode === null) { const end = new Promise(ok => proc.once('exit', ok)); proc.kill(); await end; }
    fs.rmSync(profile, { recursive: true, force: true });
  };
  return { send, close, profile };
}

async function openChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-page-'));
  const proc = spawn(CHROME, ['--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--hide-scrollbars', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-pings',
    '--disable-features=MediaRouter,OptimizationHints,IsolateSandboxedIframes', '--use-gl=angle', '--use-angle=metal', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const watch = spawn('/bin/sh', ['-c', WATCH, 'watch', String(process.pid), String(proc.pid), profile], { detached: true, stdio: 'ignore' });
  watch.unref();
  let sock;
  const { send, hear, gone } = talk('Chrome', text => sock.send(text));
  const close = async () => {
    sock?.close();
    if (proc.exitCode === null && proc.signalCode === null) {
      const gone = new Promise(ok => proc.once('exit', ok)), force = setTimeout(() => proc.kill('SIGKILL'), 3000);
      proc.kill();
      await gone;
      clearTimeout(force);
    }
    try { process.kill(-watch.pid); } catch { /* already gone */ }
    proc.stderr.destroy(); // a closing Chrome may wake Google's updater, which would keep this line open
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  };
  try {
    const host = await new Promise((ok, bad) => {
      let said = '';
      const late = setTimeout(() => bad(new Error('Chrome did not start in 30 s')), 30000);
      proc.stderr.on('data', data => {
        const found = /DevTools listening on ws:\/\/([^/]+)\//.exec(said += data);
        if (found) { clearTimeout(late); ok(found[1]); }
      });
      proc.once('exit', code => { clearTimeout(late); bad(new Error(`Chrome stopped (${code})`)); });
    });
    const tabs = await (await fetch(`http://${host}/json/list`)).json();
    sock = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((ok, bad) => { sock.onopen = ok; sock.onerror = () => bad(new Error('no line to Chrome')); });
  } catch (error) {
    await close();
    throw error;
  }
  sock.onmessage = ({ data }) => { const message = JSON.parse(data); message.method ? note(message) : hear(message); };
  sock.onclose = gone;
  return { send, close, profile };
}

async function play(url, steps, { send, profile }, out) {
  const { desk } = steps[0] ?? {};
  let size = desk ?? [402, 874];
  const screen = () => send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: desk ? 1 : 3, mobile: !desk });
  let mouse = [0, 0];
  const finger = (type, point) => {
    if (!desk || safari) return send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ x: point[0], y: point[1], id: 1 }] : [] });
    mouse = point ?? mouse;
    const kind = { touchStart: 'mousePressed', touchMove: 'mouseMoved', touchEnd: 'mouseReleased' }[type];
    return send('Input.dispatchMouseEvent', { type: kind, x: mouse[0], y: mouse[1], button: 'left', buttons: type === 'touchEnd' ? 0 : 1, clickCount: 1 });
  };
  const evaluate = async expression => {
    const { result, exceptionDetails: bad } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (bad) throw new Error(bad.exception?.description ?? bad.exception?.value ?? bad.text);
    return result.unserializableValue ?? result.value;
  };
  const shoot = async (file, format) => fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format })).data, 'base64'));
  const picture = async (name, when = '') => {
    const file = path.join(out, `${name}.png`);
    const strange = await evaluate(STRANGE);
    if (strange.length) wrong.push(`${name}: drawn in other letters than ${strange.join(', ')}`);
    await shoot(file, 'png');
    pictures.push(`${file}  ${size.join(' x ')} points${when}`);
  };
  const lift = async () => { await finger('touchEnd'); await sleep(100); }; // the click comes after the finger has left
  let news = 0; // when a finger was last on the page, or something came that had been waited for
  const pause = async () => { await sleep(50); news = Date.now(); };
  const calm = () => sleep(Math.max(0, news + GAP - Date.now()));
  const aim = async target => {
    if (typeof target !== 'string') return target;
    for (const end = Date.now() + 1500; ; await pause()) {
      const { at, why } = await evaluate(`(${FIND})(${JSON.stringify(target)})`);
      if (at) return at;
      if (Date.now() > end) throw new Error(`cannot touch "${target}": ${why}`);
    }
  };
  const press = async (target, ms, twice) => {
    await calm();
    await aim(target);
    await calm();
    const at = await aim(target);
    await finger('touchStart', at);
    await sleep(ms);
    await lift();
    if (twice) { await sleep(Math.max(0, twice - 100)); await finger('touchStart', at); await sleep(ms); await lift(); }
    news = Date.now();
  };

  const drag = async ({ drag: points, hold = 0, ms = 900, stop = 500, picture: name }) => {
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0) || 1;
    const way = lengths.flatMap((length, i) => {
      const n = Math.max(1, Math.round((ms / 1000) * 60 * (length / total)));
      return Array.from({ length: n }, (_, j) => points[i].map((v, k) => v + (points[i + 1][k] - v) * ((j + 1) / n)));
    });
    await evaluate(COUNT_FRAMES);
    await finger('touchStart', points[0]);
    await sleep(hold);
    const start = performance.now(), sent = [];
    let broken;
    // Not waiting for each move: a finger does not slow down for a slow page.
    for (const [i, point] of way.entries()) {
      await sleep(Math.max(0, start + ((i + 1) * ms) / way.length - performance.now()));
      sent.push(finger('touchMove', point).catch(error => { broken = error; }));
    }
    await Promise.all(sent);
    if (broken) throw broken;
    frames.push(...await evaluate(READ_FRAMES));
    await sleep(stop);
    if (name) await picture(name, `, finger down at ${points.at(-1).join(',')}`);
    await lift();
  };

  const strip = async ({ strip: name, ms = 2000, frames: count = 8 }) => {
    const files = [], start = performance.now();
    let last = 0;
    for (let i = 0; i < count; i++) {
      await sleep(Math.max(0, start + (i * ms) / Math.max(1, count - 1) - performance.now()));
      last = performance.now() - start;
      files.push(path.join(profile, `strip-${i}.jpg`));
      await shoot(files[i], 'jpeg');
    }
    const file = path.join(out, `${name}.jpg`);
    await promisify(execFile)('magick', [...files, '-resize', `x${size[1]}`, '-bordercolor', '#e9e4da', '-border', '4', '+append', '-quality', '85', file]);
    pictures.push(`${file}  ${count} frames, the last one ${Math.round(last)} ms after the first`);
  };

  const does = {
    wait: step => sleep(step.wait),
    until: async step => {
      for (const end = Date.now() + 15000; !(await evaluate(`Boolean(${step.until})`).catch(() => false)); await pause()) {
        if (Date.now() > end) throw new Error('not true after 15 s');
      }
    },
    sees: async step => {
      for (const words of [step.sees].flat()) for (const end = Date.now() + 15000; !(await evaluate(`(${SEES})(${JSON.stringify(words)})`).catch(() => false)); await pause()) {
        if (Date.now() > end) throw new Error(`"${words}" is not to be read on the screen after 15 s`);
      }
    },
    tap: step => press(step.tap, 60, step.twice),
    hold: step => press(step.hold, step.ms ?? 600),
    drag,
    strip,
    picture: step => picture(step.picture),
    eval: async step => {
      try {
        const got = await evaluate(step.eval);
        console.log(`eval     ${oneLine(step.eval)} -> ${oneLine(JSON.stringify(got))}`);
        if ('expect' in step && !isDeepStrictEqual(got, step.expect)) wrong.push(`${step.eval}: expected ${JSON.stringify(step.expect)}, got ${JSON.stringify(got)}`);
      } catch (error) {
        wrong.push(`${step.eval}: ${error.message}`);
      }
    },
    size: async step => { size = step.size; await screen(); await sleep(100); },
    desk: () => {},
    note: () => {},
    first: async step => {
      await send('Page.addScriptToEvaluateOnNewDocument', { source: step.first });
      await evaluate('window.__before = true; 1');
      await send('Page.reload');
      await loaded('!window.__before');
    },
  };
  const loaded = async (test) => {
    for (const end = Date.now() + 30000; !(await evaluate(`${test} && document.readyState === "complete"`).catch(() => false)); await sleep(50)) {
      if (Date.now() > end) throw new Error('the page did not finish loading in 30 s');
    }
    news = Date.now();
  };

  for (const domain of ['Page', 'Runtime', 'Log']) await send(`${domain}.enable`);
  if (!desk) {
    await send('Emulation.setUserAgentOverride', { userAgent: IPHONE, platform: 'iPhone' });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }
  await screen();
  const begins = steps.findIndex(step => !('first' in step || 'desk' in step));
  for (const { first } of steps.slice(0, begins)) if (first) await send('Page.addScriptToEvaluateOnNewDocument', { source: first });
  await send('Page.navigate', { url });
  await loaded('location.protocol === "http:"');
  for (const [i, step] of steps.entries()) {
    if (i < begins) continue;
    try {
      await does[KINDS.find(kind => kind in step)](step);
    } catch (error) {
      await picture(`wrong-${i + 1}`).catch(() => {});
      throw new Error(`step ${i + 1} ${JSON.stringify(step)}: ${error.message}`);
    }
  }
  await sleep(200); // what the last step set off may still fail
}

const safari = process.argv.includes('--safari');
const [target, script, out] = process.argv.slice(2).filter(word => !['--safari', '--fast'].includes(word));
if (!out) refuse('three arguments are needed');
let page = path.resolve(target);
if (fs.existsSync(page) && fs.statSync(page).isDirectory()) page = path.join(page, 'index.html');
if (!fs.existsSync(page)) refuse(`no such page: ${page}`);
let steps;
try {
  steps = JSON.parse(fs.readFileSync(script, 'utf8'));
  for (const step of steps) for (const kind of ['eval', 'first']) if (String(step[kind]).startsWith('@')) step[kind] = fs.readFileSync(path.join(path.dirname(script), step[kind].slice(1)), 'utf8');
} catch (error) { refuse(`cannot read the script: ${error.message}`); }
if (!Array.isArray(steps)) refuse('the script is not a list of steps');
const unknown = steps.find(step => !KINDS.some(kind => kind in Object(step)));
if (unknown !== undefined) refuse(`unknown step: ${JSON.stringify(unknown)}`);
// A mistyped "expect" would be no expectation at all.
for (const step of steps) for (const word of Object.keys(step)) if (![...KINDS, 'expect', 'ms', 'stop', 'frames', 'twice'].includes(word)) refuse(`"${word}" means nothing in ${JSON.stringify(step).slice(0, 160)}`);
fs.mkdirSync(out, { recursive: true });
for (const name of fs.readdirSync(out)) if (/^wrong-\d+\.png$/.test(name)) fs.rmSync(path.join(out, name), { force: true }); // of the last time; another page that starts now may be quicker

const server = await serve(path.dirname(page));
let browser;
try {
  if (!safari && !fs.existsSync(CHROME)) throw new Error(`no Chrome at ${CHROME}`);
  browser = await (safari ? openSafari() : openChrome());
  await play(`http://127.0.0.1:${server.address().port}/${encodeURIComponent(path.basename(page))}`, steps, browser, path.resolve(out));
} catch (error) {
  wrong.push(error.message);
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}

for (const line of pictures) console.log(`picture  ${line}`);
for (const line of errors) console.log(`error    ${oneLine(line)}`);
for (const line of wrong) console.log(`wrong    ${oneLine(line)}`);
const average = frames.reduce((a, b) => a + b, 0) / frames.length;
console.log(frames.length ? `drag     frame time: average ${average.toFixed(1)} ms, slowest ${Math.max(...frames).toFixed(1)} ms (${frames.length} frames)` : 'drag     no frames measured');
const failed = errors.length + wrong.length > 0;
console.log(failed ? `PAGE FAILED: ${errors.length} page errors, ${wrong.length} wrong` : 'PAGE OK');
process.exitCode = failed ? 1 : 0;
