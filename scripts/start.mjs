#!/usr/bin/env node
// npm run ios · npm run android · npm run web. Dit en une phrase quel outil manque, puis laisse Expo faire.
// ios/ et android/ sont tenus à la main : « expo run » les construit tels qu’ils sont, et n’est jamais lancé si l’un d’eux est incomplet,
// car il les referait alors avec « expo prebuild ».
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const stop = (sentence) => { console.error(sentence); process.exit(1); };
const works = (command, args, env = process.env) => spawnSync(command, args, { stdio: 'ignore', env }).status === 0;
const there = (...parts) => fs.existsSync(path.join(...parts));

function expo(args, env) {
  const run = spawn(process.execPath, [path.join(root, 'node_modules/expo/bin/cli'), ...args], { cwd: root, stdio: 'inherit', env });
  run.on('exit', (code) => process.exit(code ?? 1));
}

function ios() {
  if (process.platform !== 'darwin') stop('L’app iPhone ne se construit que sur un Mac.');
  if (!works('xcodebuild', ['-version'])) stop('Il manque Xcode\u00a0: installe-le depuis l’App Store, ouvre-le une fois, puis relance.');
  const env = { ...process.env, LANG: process.env.LANG || 'en_US.UTF-8' }; // CocoaPods s’arrête sans lui
  if (!works('pod', ['--version'], env)) stop('Il manque CocoaPods\u00a0: installe-le avec «\u00a0brew install cocoapods\u00a0», puis relance.');
  if (!there(root, 'ios/Bream.xcodeproj/project.pbxproj') || !there(root, 'ios/Podfile')) stop('Le dossier ios/ est incomplet\u00a0: reprends-le depuis Git.');
  expo(['run:ios', ...more], env);
}

function android() {
  const home = os.homedir();
  const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, path.join(home, 'Library/Android/sdk'), path.join(home, 'Android/Sdk'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android/Sdk')].find((one) => one && there(one, 'platform-tools'));
  if (!sdk) stop('Il manque le SDK Android\u00a0: installe Android Studio, ouvre-le une fois, puis relance.');
  const env = { ...process.env, ANDROID_HOME: sdk };
  const studio = '/Applications/Android Studio.app/Contents/jbr/Contents/Home';
  if (!env.JAVA_HOME && there(studio)) env.JAVA_HOME = studio;
  const java = spawnSync(env.JAVA_HOME ? path.join(env.JAVA_HOME, 'bin/java') : 'java', ['-version'], { encoding: 'utf8', env });
  if (!(Number(/version "(\d+)/.exec(java.stderr ?? '')?.[1]) >= 17)) stop('Il manque Java 17\u00a0: installe un JDK 17 (ou Android Studio), puis relance.');
  const said = (command, args) => spawnSync(path.join(sdk, command), args, { encoding: 'utf8', env }).stdout ?? '';
  if (!/\tdevice$/m.test(said('platform-tools/adb', ['devices'])) && !said('emulator/emulator', ['-list-avds']).trim()) {
    stop('Il manque un appareil\u00a0: crée un émulateur dans Android Studio (Device Manager), ou branche ton téléphone avec le débogage USB.');
  }
  if (!there(root, 'android/app/build.gradle') || !there(root, 'android/app/src/main/AndroidManifest.xml')) stop('Le dossier android/ est incomplet\u00a0: reprends-le depuis Git.');
  expo(['run:android', ...more], env);
}

function web() {
  if (spawnSync(process.execPath, [path.join(root, 'tools/studio/web.mjs')], { cwd: root, stdio: 'inherit' }).status !== 0) process.exit(1);
  const folder = path.join(root, 'tools/studio/out/web');
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
  const server = http.createServer((request, answer) => {
    try {
      let file = path.join(folder, decodeURIComponent(request.url.split('?')[0]));
      if (file !== folder && !file.startsWith(folder + path.sep)) throw new Error('outside the folder');
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      answer.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
    } catch {
      answer.writeHead(404).end();
    }
  });
  let port = 8080;
  server.on('error', (error) => {
    if (error.code !== 'EADDRINUSE' || port > 8100) stop(`Le serveur ne démarre pas\u00a0: ${error.message}`);
    server.listen(port += 1, '127.0.0.1');
  });
  server.on('listening', () => console.log(`Bream est là\u00a0: http://localhost:${server.address().port}   (Ctrl+C pour arrêter)`));
  server.listen(port, '127.0.0.1');
}

const [system, ...more] = process.argv.slice(2); // « npm run ios -- --device » : la suite va à Expo
const run = { ios, android, web }[system];
if (!run) stop('node scripts/start.mjs ios | android | web');
if (Number(process.versions.node.split('.')[0]) < 22) stop(`Il faut Node 24, et celui-ci est le ${process.versions.node}.`);
if (!there(root, 'node_modules/expo')) stop('Il manque les paquets\u00a0: lance d’abord «\u00a0npm ci\u00a0».');
run();
