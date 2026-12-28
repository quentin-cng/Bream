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

const { lying } = require('../src/game/lying.ts');

// fit() of modules/bream-island/game/game.js for the island alone: bounds of the land, and the camera for them.
const fit = ([x0, x1, y0, y1], width, { top, bottom }) => {
  const z = Math.min(Math.max(Math.min((width - 48) / (x1 - x0), (bottom - top) / (y1 - y0)), 0.25), 1.45);
  return { z, x: width / 2 - ((x0 + x1) / 2) * z, y: top + (bottom - top - (y1 - y0) * z) * 0.5 - y0 * z };
};

test('each point of the picture lies where the camera of the page puts it', () => {
  for (const [bounds, width, room] of [
    [[-128, 128, -60, 245], 402, { top: 118, bottom: 414 }], // the height says how large
    [[-300, 340, -60, 420], 320, { top: 80, bottom: 400 }], // the width
    [[-20, 20, -10, 20], 820, { top: 100, bottom: 900 }], // not larger than the page makes it
    [[-900, 1500, -400, 2600], 320, { top: 80, bottom: 260 }], // nor smaller
  ]) {
    const [left, high, unit] = [bounds[0] - 14, bounds[2] - 9, 2.698]; // the picture's corner in the world, its pixels in one unit
    const lies = { x: 14, y: 9, w: bounds[1] - bounds[0], h: bounds[3] - bounds[2], unit };
    const laid = lying({ w: 720, h: 951, lies }, width, room);
    const cam = fit(bounds, width, room);
    for (const [px, py] of [[0, 0], [720, 951], [300, 200]]) {
      const [x, y] = [(left + px / unit) * cam.z + cam.x, (high + py / unit) * cam.z + cam.y];
      assert.ok(Math.abs(laid.left + (px / 720) * laid.width - x) < 1e-6);
      assert.ok(Math.abs(laid.top + (py / 951) * laid.height - y) < 1e-6);
    }
  }
});

test('a picture that does not know where its island lies is shown whole, in the middle', () => {
  const laid = lying({ w: 720, h: 900, lies: null }, 402, { top: 100, bottom: 400 });
  assert.deepEqual([laid.left, laid.top, laid.width, laid.height].map(Math.round), [81, 100, 240, 300]);
});
