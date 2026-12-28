// Finds the code of a postcard in a picture that the app hands over (src/places/friends/read.ts), whatever happened to it on the way: made
// small, photographed off another screen, or somewhere in the picture of a chat. jsQR reads codes (jsqr.js, loaded only then). The page
// answers { type: 'read', id, text, small }: what the code says, and the card cut out of the picture; both null when no card is found.
'use strict';

(() => {
  // Where a card shows its code, on its 1080 × 1620: STAMP in src/rules/card.ts (a test compares them).
  const CARD = { w: 1080, h: 1620, cx: 870, cy: 204, box: 270 };
  const WIDE = 720; // pixels at most, of the card cut out
  const PATIENCE = 2000; // milliseconds; then it is not found
  const LONG = 1600; // spots are looked for at this size at most

  let library = null;
  const reader = () => (library ??= new Promise((done, failed) => {
    const script = document.createElement('script');
    script.src = 'jsqr.js';
    script.onload = () => done(window.jsQR);
    script.onerror = () => { library = null; script.remove(); failed(new Error('jsqr.js did not come')); };
    document.head.append(script);
  }));

  const sheet = document.createElement('canvas');
  const pen = () => sheet.getContext('2d', { willReadFrequently: true });

  // The pixels of a part of the picture, k times as large.
  function pixels(picture, { x, y, w, h }, k) {
    sheet.width = Math.max(1, Math.round(w * k));
    sheet.height = Math.max(1, Math.round(h * k));
    const g = pen();
    g.imageSmoothingQuality = 'high';
    g.drawImage(picture, x, y, w, h, 0, 0, sheet.width, sheet.height);
    return g.getImageData(0, 0, sheet.width, sheet.height);
  }

  const grayOf = ({ data }) => Uint8Array.from({ length: data.length / 4 }, (_, i) => (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8);

  // Blur and noise of a photograph, taken back as far as it goes: every pixel pushed away from the middle of those round it.
  function sharpen(image) {
    const { data, width, height } = image;
    const gray = grayOf(image);
    for (let y = 2; y < height - 2; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const i = y * width + x;
        let around = 0;
        for (let dy = -2 * width; dy <= 2 * width; dy += width) for (let dx = -2; dx <= 2; dx += 1) around += gray[i + dy + dx];
        const value = gray[i] + 2 * (gray[i] - around / 25);
        data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = value; // the array holds it between 0 and 255
      }
    }
    return image;
  }

  // Each pixel the middle of the nine round it.
  function smooth(gray, width, height) {
    const out = gray.slice();
    for (let i = width + 1; i < width * (height - 1) - 1; i += 1) {
      out[i] = (gray[i - width - 1] + gray[i - width] + gray[i - width + 1] + gray[i - 1] + gray[i] + gray[i + 1] + gray[i + width - 1] + gray[i + width] + gray[i + width + 1]) / 9;
    }
    return out;
  }

  // Where a code may be: patches full of hard changes between light and dark, across and down. A painting has them too, a code has most.
  // The answer: squares of the picture, the likeliest first.
  function spots(picture) {
    const k = Math.min(1, LONG / Math.max(picture.width, picture.height));
    const image = pixels(picture, { x: 0, y: 0, w: picture.width, h: picture.height }, k);
    const { width, height } = image;
    const gray = smooth(grayOf(image), width, height); // the noise of a photograph changes everywhere, a code only between its modules
    const side = 16; // of a block
    const [cols, rows] = [Math.floor(width / side), Math.floor(height / side)];
    const busy = new Float32Array(cols * rows);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        let [low, high] = [255, 0];
        for (let y = row * side; y < (row + 1) * side; y += 1) {
          for (let x = col * side; x < (col + 1) * side; x += 1) {
            const value = gray[y * width + x];
            if (value < low) low = value;
            if (value > high) high = value;
          }
        }
        if (high - low < 48) continue;
        // How often a line crosses from dark to light or back: a blurred edge is crossed like a sharp one.
        const [dark, light] = [low + (high - low) * 0.35, high - (high - low) * 0.35];
        let [across, down] = [0, 0];
        for (let line = 0; line < side; line += 1) {
          let [wasA, wasD] = [-1, -1];
          for (let step = 0; step < side; step += 1) {
            const a = gray[(row * side + line) * width + col * side + step];
            const d = gray[(row * side + step) * width + col * side + line];
            if (a < dark || a > light) { const is = a > light ? 1 : 0; if (wasA >= 0 && is !== wasA) across += 1; wasA = is; }
            if (d < dark || d > light) { const is = d > light ? 1 : 0; if (wasD >= 0 && is !== wasD) down += 1; wasD = is; }
          }
        }
        const both = Math.min(across, down) / (side * side); // stripes change one way only
        if (both > 0.05) busy[row * cols + col] = both;
      }
    }

    // Blocks that touch, or nearly, belong together.
    const seen = new Uint8Array(cols * rows);
    const found = [];
    for (let start = 0; start < busy.length; start += 1) {
      if (!busy[start] || seen[start]) continue;
      const open = [start];
      seen[start] = 1;
      let [left, right, top, bottom, weight] = [cols, 0, rows, 0, 0];
      while (open.length) {
        const at = open.pop();
        const [col, row] = [at % cols, Math.floor(at / cols)];
        [left, right, top, bottom] = [Math.min(left, col), Math.max(right, col), Math.min(top, row), Math.max(bottom, row)];
        weight += busy[at];
        for (let y = Math.max(0, row - 3); y <= Math.min(rows - 1, row + 3); y += 1) {
          for (let x = Math.max(0, col - 3); x <= Math.min(cols - 1, col + 3); x += 1) {
            const next = y * cols + x;
            if (busy[next] && !seen[next]) { seen[next] = 1; open.push(next); }
          }
        }
      }
      const [w, h] = [right - left + 1, bottom - top + 1];
      if (Math.min(w, h) < 3 || Math.max(w, h) > 1.7 * Math.min(w, h)) continue;
      // How square it is, and how thick with changes: a code is both.
      found.push({ score: weight * (weight / (w * h)) * (Math.min(w, h) / Math.max(w, h)), x: (left * side) / k, y: (top * side) / k, side: (Math.max(w, h) * side) / k });
    }
    return found.sort((a, b) => b.score - a.score).slice(0, 4);
  }

  // Each pixel made the middle of those round it, grey: it takes the grain away and keeps the edges where they are.
  function soften(image) {
    const soft = smooth(grayOf(image), image.width, image.height);
    for (let i = 0; i < soft.length; i += 1) image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = soft[i];
    return image;
  }

  // What is tried, the likeliest first: the whole picture at a size that suits most; then each spot, large and clear; then more sizes, other
  // ways of cleaning, and the parts of the picture.
  function* tries(picture) {
    const long = Math.max(picture.width, picture.height);
    const whole = { x: 0, y: 0, w: picture.width, h: picture.height };
    const at = (size) => ({ area: whole, k: Math.min(1, size / long), mend: [] });
    yield at(1000);
    const places = spots(picture);
    // Each spot with some air round it, its code brought to `size` pixels, then mended.
    function* near(size, air, ...mend) {
      for (const spot of places) {
        const more = spot.side * air;
        const [x, y] = [Math.max(0, spot.x - more), Math.max(0, spot.y - more)];
        const area = { x, y, w: Math.min(picture.width - x, spot.side + 2 * more), h: Math.min(picture.height - y, spot.side + 2 * more) };
        yield { area, k: size / spot.side, mend };
      }
    }
    yield* near(300, 0.3);
    yield* near(175, 0.1);
    yield* near(200, 0.3, sharpen);
    yield* near(200, 0.2, soften, sharpen);
    yield* near(150, 0.1, sharpen);
    yield* near(175, 0.2, sharpen, sharpen);
    yield at(700);
    yield* near(200, 0.3);
    yield* near(300, 0.3, sharpen);
    yield* near(300, 0.1, soften, sharpen);
    yield at(500);
    yield at(1300); // larger than this, one try holds the page for too long
    // No spot was the right one: the picture in overlapping parts, enlarged.
    const [w, h] = [picture.width * 0.55, picture.height * 0.4];
    for (const mend of [[], [sharpen]]) {
      for (const fy of [0, 0.5, 1]) {
        for (const fx of [1, 0.5, 0]) yield { area: { x: fx * (picture.width - w), y: fy * (picture.height - h), w, h }, k: Math.min(2, 900 / Math.max(w, h)), mend };
      }
    }
  }

  // The card as a small picture, found from where its code lies: its middle, its size and how far it is turned.
  function cutOut(picture, corners, version) {
    const [a, b, c, d] = corners;
    const middle = { x: (a.x + b.x + c.x + d.x) / 4, y: (a.y + b.y + c.y + d.y) / 4 };
    const turn = Math.atan2(b.y - a.y + c.y - d.y, b.x - a.x + c.x - d.x);
    const seen = (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - d.x, c.y - d.y) + Math.hypot(d.x - a.x, d.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y)) / 4;
    const modules = 17 + 4 * version;
    const grown = seen / (modules * Math.floor(CARD.box / (modules + 8))); // pixels of the picture for one of the card
    const k = Math.min(WIDE / CARD.w, grown); // never larger than it came
    sheet.width = Math.max(1, Math.round(CARD.w * k));
    sheet.height = Math.max(1, Math.round(CARD.h * k));
    const g = pen();
    g.fillStyle = '#fff9ec';
    g.fillRect(0, 0, sheet.width, sheet.height);
    g.imageSmoothingQuality = 'high';
    g.scale(k, k);
    g.translate(CARD.cx, CARD.cy);
    g.scale(1 / grown, 1 / grown);
    g.rotate(-turn);
    g.translate(-middle.x, -middle.y);
    g.drawImage(picture, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    return sheet.toDataURL('image/jpeg', 0.82);
  }

  async function find(address) {
    const jsQR = await reader();
    const picture = new Image();
    picture.src = address;
    await picture.decode();
    const until = performance.now() + PATIENCE;
    for (const { area, k, mend } of tries(picture)) {
      if (k > 4) continue;
      // Between two tries the page draws and listens: none of them takes long.
      await new Promise((go) => setTimeout(go, 0));
      if (performance.now() > until) break;
      const image = pixels(picture, area, k);
      for (const clean of mend) clean(image);
      const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
      if (!code?.data.startsWith('BREAM:C')) continue;
      const { topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner } = code.location;
      const corners = [topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner].map((p) => ({ x: area.x + p.x / k, y: area.y + p.y / k }));
      return { text: code.data, small: cutOut(picture, corners, code.version) };
    }
    return null;
  }

  async function answer({ id, picture }) {
    let found = null;
    try {
      if (typeof picture === 'string' && picture.startsWith('data:image/')) found = await find(picture);
    } catch (error) { // a picture that cannot be opened holds no card
      console.warn('The picture could not be read', error);
    } finally {
      free(sheet);
    }
    Phone.tell({ type: 'read', id, text: found?.text ?? null, small: found?.small ?? null });
  }

  const heard = window.fromApp; // menu.js
  window.fromApp = (message) => {
    if (message.type === 'read') answer(message);
    else heard?.(message);
  };
})();
