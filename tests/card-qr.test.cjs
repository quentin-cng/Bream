const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};

const { qr, correction, dataBytes } = require('../src/rules/qr.ts');
const jsQR = require('../modules/bream-island/game/jsqr.js'); // the reader of the page, which is not of our making

// The square as pixels, with its quiet margin of four modules.
function read(square, k = 4) {
  const side = (square.length + 8) * k;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  square.forEach((row, y) => row.forEach((ink, x) => {
    if (!ink) return;
    for (let j = 0; j < k; j += 1) for (let i = 0; i < k; i += 1) pixels.fill(0, ((y + 4) * k + j) * side * 4 + ((x + 4) * k + i) * 4, ((y + 4) * k + j) * side * 4 + ((x + 4) * k + i) * 4 + 3);
  }));
  return jsQR(pixels, side, side, { inversionAttempts: 'dontInvert' });
}

test('the correction bytes of the worked example of the standard', () => {
  const data = dataBytes('HELLO WORLD', 1);
  assert.deepEqual(data, [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
  assert.deepEqual(correction(data, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test('a code of every version from 1 to 10 is read back, full to the last sign', () => {
  const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const most = [20, 38, 61, 90, 122, 154, 178, 221, 262, 311]; // signs with correction M, as the standard has them
  let seed = 11;
  const word = (n) => Array.from({ length: n }, () => ABC[(seed = (seed * 48271) % 2147483647) % 45]).join('');
  most.forEach((signs, i) => {
    for (const length of [signs, (most[i - 1] ?? 0) + 1]) {
      for (let again = 0; again < 3; again += 1) {
        const text = word(length);
        const square = qr(text);
        assert.equal(square.length, 17 + 4 * (i + 1), `${length} signs`);
        assert.equal(read(square)?.data, text, `version ${i + 1}, ${length} signs`);
      }
    }
  });
  assert.throws(() => qr(word(312)), /too long/);
  assert.throws(() => qr('bream'), /does not have/);
});
