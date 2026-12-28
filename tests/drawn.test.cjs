// Letters inside a drawing (react-native-svg). Seen on the iPhone on 28 December 2026: the card one sends came out in thin letters, because
// there the library asks for a family and a weight, and takes the plain one when no weight is said. Browser and Android show nothing of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const SRC = path.join(__dirname, '../src');
const drawings = fs.readdirSync(SRC, { recursive: true }).map(String).filter((file) => file.endsWith('.tsx'))
  .map((file) => [file, fs.readFileSync(path.join(SRC, file), 'utf8')])
  .filter(([, code]) => /import [^;]*\bText\b[^;]*from 'react-native-svg'/.test(code));

test('letters in a drawing say how heavy they are', () => {
  assert.ok(drawings.length >= 2);
  for (const [file, code] of drawings) {
    assert.doesNotMatch(code, /fontFamily=/, file);
    assert.equal(code.match(/<Text\b/g).length, code.match(/\{\.\.\.drawn\('/g)?.length, file);
  }
});
