#!/usr/bin/env node
// Builds the whole app for a browser into tools/studio/out/web, ready for any folder and for a frame of another site.
//
//   node tools/studio/web.mjs          the build, small
//   node tools/studio/web.mjs --dev    the same with names that can be read
//
// Expo builds the app into public/index.html. Then: its addresses are made relative; the island's page is copied to game/; the pictures
// that page already has are taken from there, the app's other large ones become files that come when they are looked at, and its small ones
// go into its script; the letters in assets/fonts/ go into index.html
// and are made there from what stands in it: a frame of another site may be refused a font file, and a browser short of memory drops what it has to load. The island's more than two hundred pictures travel in a few scripts: a link opens
// sooner that way, and in a closed frame a page may read back only pictures that came in a script, which the app's picture of the island needs.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const MOST = 400; // files: a private link takes 256 in one go, the rest in a second
const PACKS = 8;
const LARGE = 8 * 1024; // from here on a picture of the app is a file of its own
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(import.meta.dirname, 'out/web');
const words = process.argv.slice(2);
if (words.some((word) => word !== '--dev')) { console.error('node tools/studio/web.mjs [--dev]'); process.exit(2); }
const fail = (why) => { console.error(`web.mjs: ${why}`); process.exit(1); };
const start = Date.now();

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter((entry) => entry.isFile())
  .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
const data = (file) => {
  const type = TYPES[path.extname(file).slice(1).toLowerCase()];
  if (!type) fail(`no kind is known for ${file}`);
  return `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
};

fs.rmSync(out, { recursive: true, force: true }); // only ever an earlier build
const expo = spawnSync(process.execPath, [path.join(root, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', out,
  ...(words.includes('--dev') ? ['--no-minify'] : [])], { cwd: root, encoding: 'utf8', env: { ...process.env, CI: '1', EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1' } });
if (expo.status !== 0) fail(`expo export failed\n${expo.stdout}${expo.stderr}`);
fs.rmSync(path.join(out, 'metadata.json'), { force: true });

fs.cpSync(path.join(root, 'modules/bream-island/game'), path.join(out, 'game'), {
  recursive: true,
  filter: (file) => !/^\.|\.(mjs|cjs|md)$/.test(path.basename(file)),
});

// Expo names everything from the root of a site, "/_expo/…" and "/assets/…"; a private link takes no name that begins with _.
fs.renameSync(path.join(out, '_expo'), path.join(out, 'app'));
const scripts = new Map(files(out).filter((file) => file.startsWith('app/') && file.endsWith('.js'))
  .map((file) => [file, fs.readFileSync(path.join(out, file), 'utf8').replace(/(["'])\/_expo\//g, '$1app/').replace(/(["'])\/assets\//g, '$1assets/')]));
const brought = fs.existsSync(path.join(out, 'assets')) ? files(path.join(out, 'assets')) : [];
for (const file of brought) {
  const address = `assets/${file}`;
  // assets/modules/bream-island/game/assets/x.<hash>.webp is game/assets/x.webp
  const page = address.replace(/^assets\/modules\/bream-island\//, '').replace(/\.[0-9a-f]{32}(?=\.\w+$)/, '');
  let instead = page;
  if (!page.startsWith('game/') || !fs.existsSync(path.join(out, page))) {
    if (fs.statSync(path.join(out, address)).size < LARGE) instead = data(path.join(out, address));
    else {
      instead = `app/pictures/${path.basename(address)}`;
      fs.mkdirSync(path.join(out, 'app/pictures'), { recursive: true });
      fs.copyFileSync(path.join(out, address), path.join(out, instead));
    }
  }
  let named = false;
  for (const [script, text] of scripts) {
    if (!text.includes(address)) continue;
    scripts.set(script, text.replaceAll(address, () => instead));
    named = true;
  }
  if (!named) fail(`no script names ${address}: has Expo changed how it writes addresses?`);
}
fs.rmSync(path.join(out, 'assets'), { recursive: true, force: true });
for (const [script, text] of scripts) fs.writeFileSync(path.join(out, script), text);

// What the app or the page's own text names stays a file as well.
const game = path.join(out, 'game');
const packs = Array.from({ length: PACKS }, () => ({ size: 0, pictures: {} }));
const where = {};
const pictures = fs.readdirSync(path.join(game, 'assets')).filter((file) => file.endsWith('.webp')).map((file) => [file, fs.statSync(path.join(game, 'assets', file)).size]);
const island = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
for (const [file, size] of pictures.sort((a, b) => b[1] - a[1])) {
  const pack = packs.reduce((least, one) => (one.size < least.size ? one : least));
  pack.size += size;
  pack.pictures[path.parse(file).name] = data(path.join(game, 'assets', file));
  where[path.parse(file).name] = packs.indexOf(pack) + 1;
  if (!island.includes(`assets/${file}`) && ![...scripts.values()].some((text) => text.includes(`game/assets/${file}`))) fs.rmSync(path.join(game, 'assets', file));
}
// Each other island has a script of its own: it comes when one goes there.
const isles = fs.readdirSync(path.join(game, 'assets'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
for (const isle of isles) {
  const held = {};
  for (const file of fs.readdirSync(path.join(game, 'assets', isle)).filter((one) => one.endsWith('.webp'))) {
    const name = `${isle}/${path.parse(file).name}`;
    held[name] = data(path.join(game, 'assets', isle, file));
    where[name] = isle;
  }
  for (const file of fs.readdirSync(path.join(game, 'assets', isle))) if (!island.includes(`assets/${isle}/${file}`)) fs.rmSync(path.join(game, 'assets', isle, file));
  if (!fs.readdirSync(path.join(game, 'assets', isle)).length) fs.rmdirSync(path.join(game, 'assets', isle));
  fs.writeFileSync(path.join(game, `assets/pack-${isle}.js`), `Object.assign(window.PACK ??= {}, ${JSON.stringify(held)});\n`);
}
packs.forEach(({ pictures: held }, i) => fs.writeFileSync(path.join(game, `assets/pack-${i + 1}.js`), `Object.assign(window.PACK ??= {}, ${JSON.stringify(held)});\n`));
const last = '<script src="game.js"></script>';
if (!island.includes(last)) fail('game/index.html is not as expected: its script game.js is missing');
fs.writeFileSync(path.join(game, 'index.html'), island.replace(last, () => `<script>
// Written by tools/studio/web.mjs: which script brings a picture. One that does not come is asked for again.
{
  const where = ${JSON.stringify(where)};
  const coming = {};
  window.PACKED = (name) => (coming[where[name]] ??= new Promise((done, fail) => {
    const script = document.createElement('script');
    script.onload = done;
    script.onerror = () => { coming[where[name]] = null; script.remove(); fail(); };
    script.src = \`assets/pack-\${where[name]}.js\`;
    document.head.append(script);
  })).then(() => window.PACK[name]);
}
</script>
${last}`));

const fonts = path.join(root, 'assets/fonts');
const letters = Object.fromEntries(fs.readdirSync(fonts).filter((file) => /\.(ttf|otf|woff2?)$/i.test(file))
  .map((file) => [path.parse(file).name, data(path.join(fonts, file))]));
const made = `window.LETTERS = ${JSON.stringify(letters)};
for (const [name, file] of Object.entries(LETTERS)) {
  document.fonts.add(new FontFace(name, Uint8Array.from(atob(file.split(',')[1]), (letter) => letter.charCodeAt(0))));
}`;
const page = path.join(out, 'index.html');
const html = fs.readFileSync(page, 'utf8');
if (!html.includes('src="/_expo/') || !html.includes('</head>')) fail('index.html is not as expected: the script of the app or </head> is missing');
fs.writeFileSync(page, html.replaceAll('="/_expo/', '="/app/').replace(/(src|href)="\//g, '$1="./').replace('</head>', () => `<script>\n${made}\n</script>\n</head>`));

const all = files(out);
const size = all.reduce((sum, file) => sum + fs.statSync(path.join(out, file)).size, 0);
if (all.length > MOST) fail(`${all.length} files, ${MOST} are the most`);
console.log(`web: ${(size / 1048576).toFixed(1)} MB, ${all.length} files, ${((Date.now() - start) / 1000).toFixed(0)} s, in ${path.relative(root, out)}`);
