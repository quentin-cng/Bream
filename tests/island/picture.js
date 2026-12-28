// For picture.json: what is in a picture the page gave, whether it lies exactly over the living island, and how it looks. Nothing sways here.
(() => {
  const real = window.matchMedia;
  window.matchMedia = (query) => (query.includes('reduced-motion') ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, query));

  const imageOf = async (message) => { const image = new Image(); image.src = message.uri; await image.decode(); return image; };
  const dataOf = (w, h, paint) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d', { willReadFrequently: true });
    paint(g);
    return g.getImageData(0, 0, w, h).data;
  };

  window.look = async (message) => {
    const image = await imageOf(message);
    const { width: w, height: h } = image;
    const data = dataOf(w, h, (g) => g.drawImage(image, 0, 0));
    const alpha = (x, y) => data[(y * w + x) * 4 + 3];
    let [left, right, top, bottom, clear, solid, light] = [w, 0, h, 0, 0, 0, 0];
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (!data[i + 3]) clear += 1;
      if (data[i + 3] > 250) { solid += 1; light += data[i] + data[i + 1] + data[i + 2]; }
      if (data[i + 3] > 8) { left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
    }
    return { size: w === message.w && h === message.h, corners: [alpha(0, 0), alpha(w - 1, 0), alpha(0, h - 1), alpha(w - 1, h - 1)], middle: alpha(w >> 1, h >> 1),
      air: [left, w - right, top, h - bottom], clear: clear / (w * h), solid: solid / (w * h), light: light / solid / 3, w, h };
  };

  // The next picture the page gives after something was done.
  window.next = (does) => new Promise((go) => {
    const n = heard('picture').length;
    does();
    const wait = () => (heard('picture').length > n ? go(heard('picture')[n]) : setTimeout(wait, 20));
    wait();
  });

  // The picture where the app lays it (src/game/lying.ts) against what is on the screen: by how many points one of them would have to be moved to
  // fit best, how much of the outline still differs then, and how much brighter the living one is.
  window.fits = async (message) => {
    const image = await imageOf(message);
    const { x, y, w, h, unit } = message.lies;
    const { top, bottom } = alone;
    const zoom = Math.min(Math.max(Math.min((width - 48) / w, (bottom - top) / h), 0.25), 1.45);
    const [W, H] = [canvas.width, canvas.height];
    const laid = dataOf(W, H, (g) => {
      g.imageSmoothingQuality = 'high';
      g.drawImage(image, (width / 2 - (x + w / 2) * zoom) * dpr, ((top + bottom) / 2 - (y + h / 2) * zoom) * dpr, (message.w / unit) * zoom * dpr, (message.h / unit) * zoom * dpr);
    });
    const living = dataOf(W, H, (g) => g.drawImage(canvas, 0, 0));
    const REACH = 9;
    let best = { off: Infinity };
    for (let dy = -REACH; dy <= REACH; dy += 1) for (let dx = -REACH; dx <= REACH; dx += 1) {
      let off = 0;
      for (let py = REACH; py < H - REACH; py += 7) for (let px = REACH; px < W - REACH; px += 7) {
        off += (living[(py * W + px) * 4 + 3] > 128) !== (laid[((py + dy) * W + px + dx) * 4 + 3] > 128);
      }
      if (off < best.off) best = { off, dx, dy };
    }
    let [both, bright, dim] = [0, 0, 0];
    for (let i = 0; i < living.length; i += 28) {
      if (living[i + 3] < 250 || laid[i + 3] < 250) continue;
      both += 1;
      bright += living[i] + living[i + 1] + living[i + 2];
      dim += laid[i] + laid[i + 1] + laid[i + 2];
    }
    return { aside: Number((Math.hypot(best.dx, best.dy) / dpr).toFixed(2)), off: Number((best.off / (both / 7)).toFixed(4)), light: Number((bright / dim).toFixed(3)) };
  };

  window.show = (message) => {
    const paper = document.createElement('div');
    paper.id = 'proof';
    paper.style = 'position:fixed;inset:0;z-index:9;display:grid;place-items:center;background:repeating-conic-gradient(#bbb 0 25%,#fff 0 50%) 0 0/24px 24px';
    paper.innerHTML = `<img src="${message.uri}" style="width:${message.w / 2}px">`;
    document.body.append(paper);
    return paper.firstChild.decode().then(() => true);
  };
  window.away = () => document.getElementById('proof').remove();
})();
