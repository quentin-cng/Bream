// The version stands in several places, because each system reads its own. They have to say the same.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const version = JSON.parse(read('package.json')).version;

test('every place that tells the version says the same', () => {
  const lock = JSON.parse(read('package-lock.json'));
  const plist = (file) => read(file).match(/CFBundleShortVersionString<\/key>\s*<string>([^<]+)</)[1];
  assert.deepEqual({
    lock: lock.version,
    root: lock.packages[''].version,
    expo: JSON.parse(read('app.json')).expo.version,
    android: read('android/app/build.gradle').match(/versionName "([^"]+)"/)[1],
    iphone: plist('ios/Bream/Info.plist'),
    widget: plist('ios/BreamWidget/Info.plist'),
  }, { lock: version, root: version, expo: version, android: version, iphone: version, widget: version });
  // On the screen without the last number while it is 0.
  assert.equal(read('src/places/profile/words.ts').match(/Bream, version ([\d.]+)/)[1], version.replace(/\.0$/, ''));
});

test('the number of the build is the same for the app and its widget', () => {
  const build = (file) => read(file).match(/CFBundleVersion<\/key>\s*<string>([^<]+)</)[1];
  assert.equal(build('ios/Bream/Info.plist'), build('ios/BreamWidget/Info.plist'));
});
