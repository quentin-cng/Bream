// For the scripts of the new app, with its screens around the island: {"first": "@shell.js"} before "@app.js", which then tells the page that
// it lives there.
window.APP = { shell: true, ...window.APP };
// What the page has said of one kind, the last of them, and how many pictures it draws in so many milliseconds.
window.heard = (type) => app.said.filter((m) => m.type === type);
window.lastOf = (type) => heard(type).at(-1);
window.drawnIn = (ms) => new Promise((go) => { const before = bream.drawn; setTimeout(() => go(bream.drawn - before), ms); });
// At full speed: a picture at every beat of the browser, which beats more slowly on a Mac that saves its battery.
window.everyBeat = (ms) => new Promise((go) => {
  const before = bream.drawn;
  let beats = 0;
  let next = requestAnimationFrame(function beat() { beats += 1; next = requestAnimationFrame(beat); });
  setTimeout(() => { cancelAnimationFrame(next); const drawn = bream.drawn - before; go(drawn > beats - 4 || `${drawn} of ${beats}`); }, ms);
});
