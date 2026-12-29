// What the island sounds like. The files lie in sounds/, each already as loud as it should be (sounds/SOURCES.txt).
//   Sound.set({ on, air, steps })   what one wants to hear: the small sounds, the air around the island, its boots on a walk
//   Sound.play('done')              one of the small ones, once: done, laid, folk, find, step
//   Sound.scene({ paint, air })     what goes on now: whether paint runs, and 'day', 'night' or null. It may be said at every picture.
//   Sound.sleep(true)               the app is not in front: nothing sounds, whatever happens
// The phone's audio runs only while something is heard, and for a moment after: it would cost battery on a walk.
'use strict';

globalThis.Sound = (() => {
  const EDGE = 0.2; // seconds a loop goes on before its beginning and after its end, so that no decoder is heard at the seam
  const STEP = 0.4; // how long each of the six steps in step.mp3 is
  const REST = 1500; // ms
  // A page shut into a frame of another site may not read its own files: it is silent there.
  const Audio = window !== window.top && window.origin === 'null' ? null : window.AudioContext || window.webkitAudioContext;

  let wants = Phone.shell ? { on: false, air: false, steps: false } : { on: true, air: true, steps: false }; // the app around it says it at once
  let context = null;
  let asleep = false;
  let now = { paint: false, air: null };
  let busy = 0; // small sounds under way
  let resting; // the timer of the rest
  let last = -1; // the last of the six steps
  const buffers = {}; // name: a promise of it, or null when it cannot be had
  const loops = {}; // name: { gain, source }
  const played = []; // the last names, for the tests

  const loud = () => !asleep && !document.hidden;

  // The files are fetched when they are first needed. A sound that does not come is missed by nobody: the game goes on without it.
  const buffer = (name) => (buffers[name] ??= fetch(`sounds/${name}.mp3`)
    .then((answer) => { if (!answer.ok) throw new Error(answer.status); return answer.arrayBuffer(); })
    .then((bytes) => new Promise((done, fail) => context.decodeAudioData(bytes, done, fail)))
    .catch(() => null));

  function awake() {
    if (!Audio) return false;
    try {
      // Beside what somebody listens to on a walk, not instead of it; and silent when the iPhone's switch says so.
      if (!context && navigator.audioSession) navigator.audioSession.type = 'ambient';
      context ??= new Audio();
    } catch { return false; }
    clearTimeout(resting);
    if (context.state !== 'running') context.resume().catch(() => {}); // a browser waits for the first touch
    return true;
  }

  function rest() {
    clearTimeout(resting);
    if (!context) return;
    if (!loud()) { context.suspend().catch(() => {}); return; }
    if (busy || Object.keys(loops).length) return;
    resting = setTimeout(() => context.suspend().catch(() => {}), REST);
  }

  async function play(name) {
    if (!loud() || !(name === 'step' ? wants.steps : wants.on) || !awake()) return;
    played.push(name);
    if (played.length > 40) played.shift();
    busy += 1;
    const asked = performance.now();
    const sound = await buffer(name);
    // One that came late would tell of something that is over.
    if (!sound || !loud() || performance.now() - asked > 600) { busy -= 1; rest(); return; }
    const source = context.createBufferSource();
    source.buffer = sound;
    source.connect(context.destination);
    source.onended = () => { busy -= 1; rest(); };
    if (name !== 'step') { source.start(); return; }
    last = (last + 1 + Math.floor(Math.random() * 5)) % 6; // never the same twice
    source.playbackRate.value = 0.94 + Math.random() * 0.12;
    source.start(0, last * STEP, STEP);
  }

  async function begin(name, over) {
    if (!awake()) return;
    const loop = loops[name] = { gain: context.createGain(), source: null };
    loop.gain.gain.value = 0;
    loop.gain.connect(context.destination);
    const sound = await buffer(name);
    if (loops[name] !== loop) return; // over before it came
    if (!sound) return;
    loop.source = context.createBufferSource();
    Object.assign(loop.source, { buffer: sound, loop: true, loopStart: EDGE, loopEnd: sound.duration - EDGE });
    loop.source.connect(loop.gain);
    loop.source.start(0, EDGE + Math.random() * (sound.duration - 2 * EDGE)); // not the same bird at every start
    loop.gain.gain.setTargetAtTime(1, context.currentTime, over);
  }

  function end(name, over) {
    const { gain, source } = loops[name];
    delete loops[name];
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(0, context.currentTime, over);
    if (source) { busy += 1; source.onended = () => { busy -= 1; gain.disconnect(); rest(); }; source.stop(context.currentTime + 5 * over); } else { gain.disconnect(); rest(); }
  }

  function hear() {
    const air = wants.air && loud() ? now.air : null;
    for (const [name, over] of [['paint', 0.12], ['day', 0.9], ['night', 0.9]]) {
      const wanted = name === 'paint' ? now.paint && wants.on && loud() : air === name;
      if (wanted && !loops[name]) void begin(name, over);
      else if (!wanted && loops[name]) end(name, over);
    }
  }

  // A browser lets nothing sound before the first touch: a mouse that goes down, a finger that goes up.
  for (const type of ['pointerdown', 'pointerup', 'click']) {
    document.addEventListener(type, () => { if (context?.state === 'suspended' && Object.keys(loops).length && loud()) context.resume().catch(() => {}); }, true);
  }
  document.addEventListener('visibilitychange', () => { hear(); if (loud()) { if (Object.keys(loops).length) awake(); } else rest(); });

  return {
    set({ on, air, steps }) { wants = { on: Boolean(on), air: Boolean(air), steps: Boolean(steps) }; hear(); },
    play(name) { void play(name); },
    scene({ paint, air }) {
      if (paint === now.paint && air === now.air) return;
      now = { paint, air };
      hear();
    },
    sleep(is) { asleep = is; hear(); if (is) rest(); },
    heard: () => ({ wants, asleep, loops: Object.keys(loops).filter((name) => loops[name].source), played: [...played], state: context?.state ?? 'none' }),
  };
})();
