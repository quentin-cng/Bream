// Fingers at random: takes the clock into its own hands, so that an hour of play takes seconds, then plays touches of every kind, most of them
// nonsense. After each one, and once all has come to rest, the island must make sense. The same seed gives the same touches.
// Played by touches.json: play(seed, how many) says "nothing wrong" or what it FOUND, with the last touches before it.
(() => {
  // Time goes on only in run(ms).
  cancelAnimationFrame(asked);
  let clock = performance.now() + 50;
  performance.now = () => clock;
  let [later, frames, ids] = [[], [], 1e6];
  window.setTimeout = (f, ms = 0) => { ids += 1; later.push({ id: ids, at: clock + ms, f }); return ids; };
  window.clearTimeout = (id) => { later = later.filter((e) => e.id !== id); };
  window.requestAnimationFrame = (f) => { frames.push(f); ids += 1; return ids; };
  const run = (ms, tick = 16.7) => {
    for (const end = clock + ms; clock < end;) {
      clock += tick;
      const due = later.filter((e) => e.at <= clock);
      later = later.filter((e) => e.at > clock);
      for (const e of due) e.f();
      const now = frames;
      frames = [];
      for (const f of now) f(clock);
    }
  };
  canvas.setPointerCapture = () => {};
  asked = 0;
  last = clock;
  wake();
  run(3000);

  window.play = (seed, count) => {
    const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const found = [];
    const story = [];
    const say = (what) => { if (found.length < 5 && !found.some((one) => one.startsWith(`${what} after`))) found.push(`${what} after ${story.slice(-4).join(', ')}`); };
    // Every ninth picture is enough.
    const drawAll = draw;
    draw = (t) => { if (drawn % 9 === 0) drawAll(t); };

    // Steps never get lost: what is painted and what is in the bank grow by what was walked.
    let [sunk, before, walkedBefore] = [0, 0, 0];
    const total = () => S.bank + S.pieces.reduce((sum, p) => sum + p.paint, 0);
    const countAgain = () => { sunk = 0; before = total(); walkedBefore = S.walked; };
    countAgain();
    const dropAll = drop;
    drop = (speed) => {
      const grows = drag.target && drag.kind === 'card' && pieceAt(drag.target);
      if (grows) sunk += grows.paint;
      const lands = drag.target || (!S.seen && drag.finger.y < handTop() - 6); // the very first one cannot miss
      const many = S.pieces.length + (drag.kind === 'card' && lands && !grows ? 1 : 0);
      dropAll(speed);
      if (S.pieces.length !== many) say('a drop changed the number of pieces');
    };

    const folkNow = () => S.pieces.flatMap((p) => p.who || []);
    let folk = folkNow();
    const makesSense = () => {
      const places = S.pieces.map(keyOf);
      if (new Set(places).size !== places.length) say('two pieces on one place');
      if (!inOnePart(S.pieces)) say('the island is in two parts');
      const who = folkNow();
      if (new Set(who).size !== who.length) say('someone is there twice');
      for (const one of folk) if (!who.includes(one)) say(`${one} is gone`);
      folk = who;
      const off = total() + sunk - before - (S.walked - walkedBefore);
      if (Math.abs(off) > 12) say(`steps off by ${off.toFixed(0)}`);
    };

    let slowest = 0;
    const rest = () => {
      let ms = 0;
      for (; ms < 40000 && (landMoving || glide || roam || stand > 0 || flights.length || landing || party || meeting || said || shows || stamps.length || (S.bank >= 1 && drawings().length)); ms += 50) run(50);
      slowest = Math.max(slowest, ms);
      run(400);
      if (landMoving) say('the land never rests');
      if (glide || roam) say('the camera never rests');
      if (party || pour || spots || flights.length) say(`never over: ${[party && 'the celebration', pour && 'the pour', spots && 'the free places', flights.length && 'a flight'].filter(Boolean)}`);
      if (Math.abs(today().phone + today().finger - tally) > 1) say('the counter is behind');
      const [land, pieces] = [[...reach.keys()], S.pieces.map(keyOf)].map((keys) => keys.sort().join(' '));
      if (land !== pieces) say(`land left behind: ${land} for ${pieces}`);
      if ([...reach.values()].some((v) => v.k !== 1)) say('land half out');
      const home = fit([...S.pieces]);
      if (['x', 'y', 'z'].some((a) => Math.abs(home[a] - cam[a]) > 0.01)) say('the camera is not home');
      if (framed.length) say('free places still framed');
      if ([...streams.keys()].some((pond) => !S.pieces.includes(pond))) say('water of a pond that is gone');
      if (stands || stand) say('it still stands');
      if (drag || touch || walking) say('a finger is still there');
      run(3500);
      const pictures = drawn;
      run(3000);
      if (drawn - pictures > 120 && !drawings().length && dusk === (isEvening() ? 1 : 0)) say(`it draws ${drawn - pictures} pictures in 3 s at rest`);
      makesSense();
    };

    const event = (type, x, y, id = 1, first = true) => ({ type, clientX: x, clientY: y, pointerId: id, isPrimary: first, preventDefault() {} });
    const start = () => {
      const k = luck();
      if (k < 0.45) { const c = cardRect(Math.floor(luck() * 4)); return ['card', c.x + c.w / 2, c.y + 50]; }
      if (k < 0.8) { const at = toScreen(worldOf(S.pieces[Math.floor(luck() * S.pieces.length)])); return ['piece', at.x, at.y]; }
      if (k < 0.95) { const b = walkButton(); return ['walk', b.x, b.y]; }
      return ['sky', luck() * width, luck() * height * 0.6];
    };
    // The second one goes away from the first, or towards it, and the view is never lost.
    let pinches = 0;
    const twoFingers = () => {
      if (!touch?.second) return;
      pinches += 1;
      const far = pinches % 3 ? 90 : -60;
      for (let i = 1; i <= 8; i += 1) { move(event('pointermove', 200 + (far * i) / 8, 300 + (far * i) / 8, 2, false)); run(16); }
      if (roam && !(cam.z > roam.home.z * 0.5 && cam.z < nearest() * 1.8 && Math.abs(toScreen({ x: 0, y: 0 }).x) < 3000)) say('the view is lost');
    };
    // Things that happen while a finger is down.
    const mishap = () => {
      const k = luck();
      if (k < 0.08) { story.push('resize'); Object.assign(canvas.style, { width: `${luck() < 0.5 ? 402 : 375}px`, height: `${luck() < 0.5 ? 874 : 720}px` }); resize(); }
      else if (k < 0.14) { story.push('second finger'); down(event('pointerdown', 200, 300, 2, false)); twoFingers(); up(event('pointerup', 200, 300, 2, false)); }
      else if (k < 0.18) { story.push('blur'); letGo(); }
      else if (k < 0.21) { story.push('lost finger'); down(event('pointerdown', 30, 200, 3)); }
      else if (k < 0.24) { story.push('steps'); S.bank += 700; before += 700; }
    };
    // And between two touches.
    const between = () => {
      const k = luck();
      if (k < 0.06) { story.push('other island'); showIsland(shown === 'big' ? 'own' : 'big'); folk = folkNow(); countAgain(); }
      else if (k < 0.09) { story.push('from the start'); begin(shown === 'big' ? grown() : fresh()); folk = folkNow(); countAgain(); }
      else if (k < 0.15) { story.push('menu'); document.getElementById('dots').click(); }
      else if (k < 0.2) { story.push('evening'); document.getElementById('evening').click(); }
      else if (k < 0.26) {
        story.push('reload');
        const all = () => JSON.stringify(S.pieces.map((p) => [p.id, p.x, p.y, p.paint, p.who]));
        save();
        const was = all();
        delete kept[shown];
        begin(load());
        if (all() !== was) say('a reload changed the pieces');
        countAgain();
      }
    };

    let drags = 0;
    for (let i = 0; i < count; i += 1) {
      let [kind, x, y] = start();
      story.push(kind);
      down(event('pointerdown', x, y));
      run(kind === 'piece' ? (luck() < 0.8 ? 400 : luck() * 350) : kind === 'walk' ? luck() * 4000 : 20);
      const ways = kind === 'walk' ? 0 : 1 + Math.floor(luck() * 4);
      for (let j = 0; j < ways; j += 1) {
        let [toX, toY] = [luck() * width, 60 + luck() * (handTop() - 60)];
        if (luck() < 0.6) {
          const place = drag?.places[Math.floor(luck() * drag.places.length)];
          if (place) { const at = toScreen(worldOf(place)); [toX, toY] = [at.x, at.y + (drag.hold ? 16 : 70)]; }
        }
        if (kind === 'card' && !j) [toX, toY] = [x, y - 200];
        const moves = 2 + Math.floor(luck() * 12);
        for (let s = 1; s <= moves; s += 1) { move(event('pointermove', x + ((toX - x) * s) / moves, y + ((toY - y) * s) / moves)); run(16); }
        [x, y] = [toX, toY];
        mishap();
      }
      if (drag) drags += 1;
      const end = luck();
      if (end < 0.8) up(event('pointerup', x, y, touch?.id));
      else if (end < 0.9) { story.push('cancel'); up(event('pointercancel', x, y, touch?.id)); }
      else letGo();
      makesSense();
      between();
      if (luck() < 0.5) run(luck() * 600); else { story.push('rest'); rest(); }
    }
    rest();
    draw = drawAll;
    drop = dropAll;
    canvas.style.width = canvas.style.height = '';
    resize();
    console.log(`${count} touches, ${drags} ended in a drag, ${pinches} with two fingers, ${S.pieces.length} pieces, at most ${slowest} ms to rest`);
    return found.length ? `FOUND ${found.join(' | ')}` : 'nothing wrong';
  };
})();
1
