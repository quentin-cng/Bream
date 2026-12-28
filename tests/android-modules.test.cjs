// What only a phone can show, and what of it can be read in the code. Seen on the emulator on 28 December 2026: the app's code loaded anew
// ended the app, because the walk still spoke to a module that was gone; and a reminder may come an hour late where one kind of alarm is set.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const MODULES = path.join(__dirname, '../modules');
const kotlin = fs.readdirSync(MODULES, { recursive: true }).map(String)
  .filter((file) => file.endsWith('.kt') && !file.includes(`${path.sep}build${path.sep}`))
  .map((file) => [file, fs.readFileSync(path.join(MODULES, file), 'utf8')]);

test('a module that listens to what outlives it lets go when it ends', () => {
  const listening = kotlin.filter(([, code]) => /\bOnStartObserving\b/.test(code));
  assert.ok(listening.length > 0);
  for (const [file, code] of listening) assert.match(code, /\bOnDestroy\b/, file);
});

test('a reminder has two alarms, and is shown once', () => {
  const [, code] = kotlin.find(([file]) => file.endsWith('Reminders.kt'));
  const part = (name) => code.slice(code.indexOf(`fun ${name}(`)).split(/\n  }\n/)[0];
  assert.match(part('set'), /setAndAllowWhileIdle\(/); // also in the deep sleep of a phone that lies still
  assert.match(part('set'), /setWindow\(/); // within ten minutes, else
  assert.ok(part('show').indexOf('keep(context, list - one)') < part('show').indexOf('.notify('), 'the second alarm would show it again');
  assert.ok(part('show').includes('keep(context, list - one)'));
});
