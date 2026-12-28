// What a page cannot do by itself: saves that last, small knocks in the hand, Apple Health. In the app the view in ../ios does it, which
// lays the saves into window.BREAM before the page begins; in a browser the saves lie in its storage, and the rest is not there. The new app
// around the island (window.BREAM.shell, or ?app on a page in a frame) has screens of its own: the island is then one of its places.
'use strict';

globalThis.Phone = (() => {
  // The iPhone's web view has a bridge of its own, Android's gives the object breamApp.
  const app = window.BREAM ? window.webkit?.messageHandlers?.bream || window.breamApp : null;
  // In a browser the app holds the page in a frame: it answers for Apple Health, the saves stay in the browser.
  const frame = !app && window.parent !== window && new URLSearchParams(location.search).has('app');
  const tell = (message) => {
    if (app) app.postMessage(JSON.stringify(message));
    else if (frame) window.parent.postMessage({ bream: message }, '*');
  };
  if (frame) window.addEventListener('message', (e) => { if (e.source === window.parent && e.data?.bream) window.fromApp?.(e.data.bream); });
  const KEY = (slot) => `bream-island-${slot}`;
  if (app) document.getElementById('phone').classList.add('app');

  // The same page twice in a browser: what the other one wrote is newer. Nothing more is kept here, and it begins anew when it is seen again
  // (in a frame the app sees to that).
  let old = false;
  if (!app) window.addEventListener('storage', ({ key }) => { if (key === KEY('own')) old = true; });
  if (!app && !frame) document.addEventListener('visibilitychange', () => { if (old && !document.hidden) location.reload(); });

  return {
    inApp: Boolean(app) || frame,
    browser: frame, // the app itself is in a browser: no Health there, its days are examples
    shell: window.BREAM?.shell === true || frame,
    away: false, // the app shows something else: nothing is drawn and nothing knocks (game.js, leave)
    tell,
    // The saved island as text, and the one before it, in case the last one is broken.
    saved(slot) {
      if (app) return [window.BREAM.saves?.[slot], window.BREAM.before?.[slot]].filter(Boolean);
      try { return [localStorage.getItem(KEY(slot))].filter(Boolean); } catch { return []; }
    },
    save(slot, island) {
      if (app) { tell({ type: 'save', slot, island }); return; }
      if (old) return;
      try { localStorage.setItem(KEY(slot), island); } catch { /* it lasts as long as the page */ }
    },
    // light: something is taken up. selection: it hangs over another place. medium: it stands. success: a drawing is painted. rigid: all is
    // erased.
    feel(kind) { if (!this.away) tell({ type: 'haptic', kind }); },
    // The page once more from its beginning.
    restart() { if (app) tell({ type: 'restart' }); else location.reload(); },
  };
})();
