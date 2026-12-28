// Helpers for plan.json, there again after every reload. The walk's clock can be put forward, beat by beat as if it had run, so that 30
// minutes need not take 90 seconds; `keep` changes the app's save before a reload; `show` scrolls a thing into the middle of the screen.
// Its names stay its own: the island in its frame has the same ones.
(() => {
  const now = Date.now.bind(Date);
  let ahead = 0;
  Date.now = () => now() + ahead;
  const [every, end] = [window.setInterval.bind(window), window.clearInterval.bind(window)];
  const beats = new Map();
  window.setInterval = (does, ms, ...more) => { const id = every(does, ms, ...more); if (ms === 1000) beats.set(id, does); return id; };
  window.clearInterval = (id) => { beats.delete(id); end(id); };
  window.skip = (seconds) => {
    for (let left = seconds; left > 0; left -= 2) { ahead += Math.min(2, left) * 1000; beats.forEach((does) => does()); }
    return 1;
  };
  window.ago = (days) => { const d = new Date(); d.setDate(d.getDate() - days); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  window.kept = () => JSON.parse(localStorage.getItem('bream-app-keep'));
  // From then on the app cannot write over it: the reload comes next.
  window.keep = (change) => {
    const write = Storage.prototype.setItem;
    const save = JSON.stringify({ ...window.kept(), ...change });
    write.call(localStorage, 'bream-app-keep', save);
    Storage.prototype.setItem = function (key, value) { if (key !== 'bream-app-keep') write.call(this, key, value); };
    return 1;
  };
  // A plan in a week, with these walks of it done already on the days before.
  window.planAt = (level, week, felt, more) => window.keep({ plan: { level, week, weeks: week, since: window.ago(60), walks: week * 3 + felt.length, seconds: 30000,
    done: felt.map((one, i) => ({ day: window.ago(2 * (felt.length - i)), walk: 'before' + i, felt: one })), last: window.ago(2), ...more } });
  const plain = (text) => text.replace(/\u00a0/g, ' ');
  const find = (words) => [...document.querySelectorAll('[aria-label], [role=button]')].find((e) => plain(e.getAttribute('aria-label') || e.textContent).includes(words) && e.getBoundingClientRect().width);
  window.show = (words) => { find(words).scrollIntoView({ block: 'center' }); return 1; };
  window.reads = (words) => plain(document.body.innerText).includes(words);
})();
