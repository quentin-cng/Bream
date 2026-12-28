// The app round the page in a browser, as src/game/IslandView.web.tsx does it: the island in a frame with ?app, spoken with by postMessage,
// { bream: message } both ways. Played on the page itself, whose own island it replaces: {"eval": "@parent.js"}. window.app as in app.js:
// total (what Health has counted), said (what the page said), send.
(() => {
  document.body.innerHTML = '<iframe title="Ton île" src="index.html?app" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>';
  const frame = document.querySelector('iframe');
  const app = window.app = { total: 0, said: [] };
  window.isle = () => frame.contentWindow;
  window.heard = (type) => app.said.filter((m) => m.type === type);
  app.send = (message) => frame.contentWindow.postMessage({ bream: message }, '*');
  const answers = {
    health: () => ({ type: 'health', status: 'new' }),
    connect: () => ({ type: 'health', status: 'asked' }),
    steps: ({ since }) => ({ type: 'steps', since, total: app.total, today: app.total }),
  };
  addEventListener('message', (event) => {
    const message = event.data?.bream;
    if (event.source !== frame.contentWindow || !message) return;
    app.said.push(message);
    if (message.type === 'ready') app.send({ type: 'enter' });
    const answer = answers[message.type]?.(message);
    if (answer) app.send(answer);
  });
  return 'a parent';
})()
