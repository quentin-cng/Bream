// Stands in for the app round the page: {"first": "@app.js"}. It answers like modules/bream-island/ios and src/game/answerIsland.ts do, and
// keeps the saves over a reload. The tests steer it with window.app:
//   total, today   what Health has counted since the page's moment, and on this day; null: nothing to be seen; total 'failed': no answer
//   slow           how many milliseconds it takes to count (30)
//   status         'new', 'none' or 'error'; asking for the permission turns 'new' into 'asked' and leaves the others as they are
// and read there what the page said (said) and which knocks it gave (felt). window.APP = { … } in a "first" before this one, or what lies
// in localStorage under app-health, sets the first three from the start. window.APP = { shell: true }: the new app, with screens of its own;
// first: what it says first, instead of { type: 'enter' }.
(() => {
  const shelf = (name) => { try { return JSON.parse(localStorage.getItem(name)) || {}; } catch { return {}; } };
  const app = window.app = { total: 0, today: 0, slow: 30, status: 'new', ...window.APP, ...shelf('app-health'), said: [], felt: [] };
  window.BREAM = { saves: shelf('app-saves'), before: shelf('app-before'), ...(app.shell && { shell: true }) };
  let ready = false;
  const waiting = app.shell ? [app.first || { type: 'enter' }] : []; // the new app says at once what is to be seen
  app.send = (message) => { if (ready) window.fromApp(message); else waiting.push(message); };
  const later = (message, ms = 30) => setTimeout(() => app.send(message), ms);
  const answers = {
    ready: () => { ready = true; for (const message of waiting.splice(0)) window.fromApp(message); },
    save: ({ slot, island }) => {
      const saves = shelf('app-saves');
      localStorage.setItem('app-before', JSON.stringify({ ...shelf('app-before'), [slot]: saves[slot] }));
      localStorage.setItem('app-saves', JSON.stringify({ ...saves, [slot]: island }));
    },
    haptic: ({ kind }) => app.felt.push(kind),
    health: () => later({ type: 'health', status: app.status }),
    connect: () => {
      if (app.status === 'new') app.status = 'asked';
      localStorage.setItem('app-health', JSON.stringify({ status: app.status }));
      later({ type: 'health', status: app.status }, 200);
    },
    steps: ({ since }) => later(app.total === 'failed' ? { type: 'steps', since, failed: true } : { type: 'steps', since, total: app.total, today: app.today }, app.slow),
  };
  const postMessage = (text) => {
    const message = JSON.parse(text);
    app.said.push(message);
    answers[message.type]?.(message);
  };
  if (window.webkit) (app.line = window.webkit.messageHandlers.bream).postMessage = postMessage; // page.mjs --safari has one that nobody hears
  else window.webkit = { messageHandlers: { bream: { postMessage } } };
})();
