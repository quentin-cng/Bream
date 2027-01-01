// For start.json: what the app shows at its start before the living island is there, against that one. at(22.5) starts it anew at that hour, with
// all it has kept. After noon.js, in the app and in the island's frame. Nothing sways here, so that the two can be laid on each other.
(() => {
  outside(Number(sessionStorage.getItem('hour') ?? 12));
  const real = window.matchMedia;
  window.matchMedia = (query) => (query.includes('reduced-motion')
    ? { matches: !sessionStorage.getItem('moves'), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : real.call(window, query));
  if (window.top !== window) return;

  const kept = (name) => JSON.parse(localStorage.getItem(name));
  if (sessionStorage.getItem('grown') === 'next') {
    sessionStorage.setItem('grown', 'yes');
    const order = ['grove', 'moulin', 'maison-3', 'garden', 'fontaine', 'pond', 'phare'];
    const pieces = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]].map(([x, y], i) => ({ id: order[i], x, y, paint: 9999, order: i }));
    localStorage.clear();
    localStorage.setItem('bream-app-keep', JSON.stringify({ v: 1, hello: '2026-12-01', first: '2026-12-01', goals: [{ from: '2026-12-01', steps: 6000 }] }));
    localStorage.setItem('bream-example-health', '"asked"');
    localStorage.setItem('bream-island-own', JSON.stringify({ pieces, order: 7, bank: 0, walked: 30000, seen: true, day: { key: new Date().toDateString(), phone: 0, finger: 0 },
      hints: { spare: 1 }, linked: true, book: { since: Date.now(), counted: 0 } }));
  }
  window.at = (hour) => { sessionStorage.setItem('hour', hour); window.gone = true; setTimeout(() => location.reload(), 0); return hour; };
  window.grown = () => { sessionStorage.setItem('grown', 'next'); return at(12); };
  window.lights = () => (kept('bream-app-keep')?.shots ?? []).map((shot) => (shot.evening ? 'evening' : 'day')).sort().join();
  window.living = (what) => document.querySelector('iframe')?.contentWindow.eval(what);
  window.stands = () => { try { return living('isSeen && Boolean(alone)'); } catch { return false; } };

  // What stood under the living island from the first moment on: the light of the picture, and whether the question for Health was ever seen.
  window.saw = [];
  const watch = () => {
    const picture = document.querySelector('img')?.src ?? '';
    const shot = kept('bream-app-keep')?.shots?.find((one) => localStorage.getItem(`bream-app-picture-${one.at}`) === picture);
    const now = [picture ? (shot ? (shot.evening ? 'evening' : 'day') : 'first') : '', document.body?.innerText.includes('Relie Apple Santé') ? 'asks' : ''].join(' ').trim();
    if (picture && window.saw.at(-1) !== now) window.saw.push(now); // a slow browser has the words a moment before it
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);

  // The phone has ended the page, and the view makes it anew: whether the picture was there all the time until the living one stood again. What
  // the view of a phone says is said by the page itself here, and its process takes as long to begin again as the app takes to hear of it.
  window.shows = () => {
    let all = 1;
    for (let at = document.querySelector('img')?.parentElement; at; at = at.parentElement) all *= getComputedStyle(at).opacity; // the img itself is never seen
    return all;
  };
  window.ended = async () => {
    const next = () => new Promise(requestAnimationFrame);
    const anew = () => { try { return !living('window.over') && stands(); } catch { return false; } };
    living("window.over = true; Phone.tell({ type: 'gone' })");
    const began = performance.now();
    while (shows() < 1 && performance.now() - began < 1000) await next();
    const late = performance.now() - began;
    if (late > 300) return `the picture came only after ${Math.round(late)} ms`;
    living('location.reload()');
    let [frames, bare] = [0, 0];
    while (!anew()) { await next(); frames += 1; bare += shows() < 1; }
    return bare ? `the sky alone in ${bare} of ${frames} frames` : true;
  };

  // By how many points the living one stands beside the picture, how much of the outline differs, and how much brighter it is.
  window.covers = async () => {
    const picture = document.querySelector('img');
    await picture.decode();
    const canvas = living('canvas');
    const [W, H, dpr] = [canvas.width, canvas.height, living('dpr')];
    const dataOf = (paint) => {
      const g = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
      paint(g);
      return g.getImageData(0, 0, W, H).data;
    };
    const [box, frame] = [picture.getBoundingClientRect(), document.querySelector('iframe').getBoundingClientRect()];
    const laid = dataOf((g) => { g.imageSmoothingQuality = 'high'; g.drawImage(picture, (box.left - frame.left) * dpr, (box.top - frame.top) * dpr, box.width * dpr, box.height * dpr); });
    const alive = dataOf((g) => g.drawImage(canvas, 0, 0));
    const REACH = 9;
    let best = { off: Infinity };
    for (let dy = -REACH; dy <= REACH; dy += 1) for (let dx = -REACH; dx <= REACH; dx += 1) {
      let off = 0;
      for (let y = REACH; y < H - REACH; y += 7) for (let x = REACH; x < W - REACH; x += 7) {
        off += (alive[(y * W + x) * 4 + 3] > 128) !== (laid[((y + dy) * W + x + dx) * 4 + 3] > 128);
      }
      if (off < best.off) best = { off, dx, dy };
    }
    let [both, bright, dim] = [0, 0, 0];
    for (let i = 0; i < alive.length; i += 28) {
      if (alive[i + 3] < 250 || laid[i + 3] < 250) continue;
      both += 1;
      bright += alive[i] + alive[i + 1] + alive[i + 2];
      dim += laid[i] + laid[i + 1] + laid[i + 2];
    }
    const [aside, off, light] = [Math.hypot(best.dx, best.dy) / dpr, best.off / (both / 7), bright / dim];
    return (aside <= 0.75 && off < 0.08 && Math.abs(light - 1) < 0.03) || `${aside.toFixed(2)} points aside, ${(off * 100).toFixed(1)} % of the outline, ${light.toFixed(3)} times as bright`;
  };
})();
