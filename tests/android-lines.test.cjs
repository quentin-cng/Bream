// From Android 15 on a line also counts what a letter overhangs, for an app made for it. React Native measures a text without that and then
// gives it exactly this width: « Jours à l’objectif » lost its last word. The theme therefore has every text laid out as it was measured.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('on Android a text is laid out by the rule it was measured by', () => {
  const styles = read('android/app/src/main/res/values/styles.xml');
  const style = (name) => styles.match(new RegExp(`<style name="${name}"[^>]*>([\\s\\S]*?)</style>`))?.[1] ?? '';
  const words = style('AppTheme').match(/<item name="android:textViewStyle">@style\/(\w+)</)?.[1];
  assert.ok(words, 'the theme names no style for texts');
  assert.match(style(words), /<item name="android:useBoundsForWidth"[^>]*>false</);
});

test('React Native still measures without what overhangs; once it does not, the theme has to let go of it', () => {
  const measures = read('node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/views/text/TextLayoutManager.kt');
  // 0.86 looks the method up and never calls it.
  assert.equal(measures.match(/setUseBoundsForWidth\(|setUseBoundsForWidthMethod\?*\.invoke/g), null);
});
