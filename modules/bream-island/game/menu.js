// The menu behind the three dots, the paper that asks for Apple Health, and what the app says to the page. Ordinary buttons over the canvas,
// so that VoiceOver finds them too. How they look is in index.html.
'use strict';

const Menu = (() => {
  const [phone, dots, light, menu, ask, health, renew, keep, erase] = ['phone', 'dots', 'light', 'menu', 'ask', 'health', 'renew', 'keep', 'erase'].map((id) => document.getElementById(id));

  // ------------------------------------------------------------------ the menu
  let open = false;
  const SWITCHES = {
    finger: { on: () => byFinger(), flip: () => { S.finger = !S.finger; } },
    evening: { on: () => isEvening(), flip: () => { chosen = !isEvening(); } },
    big: { on: () => shown === 'big', flip: () => showIsland(shown === 'big' ? 'own' : 'big') },
  };

  function write() {
    const own = Phone.inApp && shown === 'own';
    health.hidden = !own || status === 'none';
    health.classList.toggle('done', Boolean(S.linked));
    health.querySelector('b').textContent = S.linked ? 'Relié' : 'Relier';
    for (const [id, { on }] of Object.entries(SWITCHES)) document.getElementById(id).setAttribute('aria-checked', on());
    document.getElementById('finger').hidden = !own || status === 'none';
  }

  // To erase asks once more: where the finger is, the answer is to keep.
  function sure(asks) {
    renew.hidden = asks;
    keep.hidden = erase.hidden = !asks;
  }

  // In the new app the button leads back, and what the menu holds is on a screen of the app.
  const CROSS = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M5.6 5.9Q12.2 9.9 16.5 16.3M16.3 5.5Q12.1 12.1 5.7 16.4"/></svg>';
  if (Phone.shell) {
    menu.hidden = true;
    phone.classList.add('alone');
    dots.setAttribute('aria-label', 'Revenir');
    for (const name of ['aria-controls', 'aria-expanded']) dots.removeAttribute(name);
    dots.innerHTML = CROSS;
  }

  // The button with the moon by day and the sun in the evening: what a touch brings. It goes before the clock until night or day comes outside.
  const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.6 14.6A8.4 8.4 0 0 1 9.4 4.4a8.4 8.4 0 1 0 10.2 10.2Z"/></svg>';
  const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6"/><path d="M12 2.2v1.9M12 19.9v1.9M2.2 12h1.9M19.9 12h1.9M5.1 5.1l1.3 1.3M17.6 17.6l1.3 1.3M5.1 18.9l1.3-1.3M17.6 6.4l1.3-1.3"/></svg>';
  function lit(evening) {
    light.innerHTML = evening ? SUN : MOON;
    light.setAttribute('aria-label', evening ? 'Passer au jour' : 'Passer à la nuit');
  }
  lit(false);
  light.addEventListener('click', () => {
    Phone.feel('selection');
    lookOut(); // else the next look takes this for a new day, and forgets it
    chosen = !isEvening();
    wake();
  });

  function show(on) {
    if (on) { write(); sure(false); hush(); }
    open = on;
    menu.classList.toggle('open', on);
    menu.inert = !on;
    dots.setAttribute('aria-expanded', on);
    wake();
  }

  dots.addEventListener('click', () => {
    if (film) { Phone.feel('light'); endFilm(true); return; }
    if (!Phone.shell) { show(!open); return; }
    Phone.feel('light');
    Phone.tell({ type: 'back' });
  });
  for (const [id, { flip }] of Object.entries(SWITCHES)) {
    document.getElementById(id).addEventListener('click', () => {
      flip();
      Phone.feel('selection');
      save();
      write();
      read();
      wake();
    });
  }
  renew.addEventListener('click', () => sure(true));
  keep.addEventListener('click', () => sure(false));
  erase.addEventListener('click', () => {
    Phone.feel('rigid');
    show(false);
    begin(shown === 'big' ? grown() : fresh(S));
    save();
    read();
  });

  // What « Tout effacer » does; from the app it is always one's own island, and that is the one that is seen after it.
  function startOver() {
    endFilm();
    letGo();
    Phone.feel('rigid');
    const own = mine();
    if (shown !== 'own') {
      save();
      owned(own).forEach(dry);
      shown = 'own';
    }
    ashore();
    begin(fresh(own));
    Voyage.forget();
    save();
    write();
    read();
    tellIsland();
  }

  // A switch of the menu, set from the app.
  function tryOut(what, on) {
    endFilm();
    const want = Boolean(on);
    if (what === 'finger') {
      mine().finger = want;
      save(mine(), 'own');
    } else if (what === 'evening') {
      lookOut(); // else the next look takes this for a new day, and forgets it
      chosen = want;
      save();
    } else if (what === 'big') {
      if (want !== (shown === 'big')) showIsland(want ? 'big' : 'own');
      save();
    } else if (what === 'isles') {
      mine().everywhere = want;
      save(mine(), 'own');
    } else return;
    write();
    read();
    wake();
    tellIsland();
  }

  // ------------------------------------------------------------------ Apple Health
  // The page is the same on both phones; what keeps the steps is not called the same.
  const android = /Android/.test(navigator.userAgent);
  const HEALTH = android ? 'Santé Connect' : 'Apple Santé';
  const SHORT = android ? HEALTH : 'Santé';
  // From Android 14 on Santé Connect counts by itself, beginning when the first app may read: nothing yet is nobody's fault.
  const counts = window.BREAM?.android >= 34;
  health.firstChild.textContent = HEALTH + ' ';
  let status = null; // what the app says of it: new, asked, none, error
  let seen = null; // the last reading: null none so far, false nothing can be seen, true steps
  let paper = null; // which of the papers is there
  let asking = false; // for the permission: the next word of Health is the answer
  let toLink = false; // the app wants Health linked before it has said anything of it

  function connect() {
    asking = true;
    ask.querySelector('.key').disabled = true;
    Phone.tell({ type: 'connect' });
  }
  const PAPERS = {
    offer: ['Tes vrais pas peignent ton dessin.', '', 'Relier ' + HEALTH, connect],
    error: [SHORT + ' ne répond pas.', '', 'Réessayer', connect],
    empty: Phone.browser ? ['Aucun pas pour l’instant.', 'La journée d’exemple commence à peine.', '']
      : counts ? ['Pas encore de pas.', HEALTH + ' les compte à partir de maintenant. Marche un peu, ils arrivent ici.', '']
      : ['Aucun pas pour l’instant.', android ? 'Vérifie qu’une appli, comme Samsung Health, écrit tes pas dans Santé Connect, et que Bream peut les lire.'
        : 'Marche un peu, ou vérifie l’accès dans Santé.', 'Ouvrir ' + SHORT, () => Phone.tell({ type: 'openHealth' })],
  };
  ask.querySelector('.key').addEventListener('click', () => PAPERS[paper]?.[3]());
  ask.querySelector('.plain').addEventListener('click', () => { S.finger = true; save(); tend(); wake(); });
  health.addEventListener('click', () => { if (S.linked) Phone.tell({ type: 'openHealth' }); else { show(false); connect(); } });

  // It is asked for when it means something: a drawing of one's own stands there and waits for steps.
  function needed() {
    if (!status || alone || shown !== 'own' || S.finger || greeted < 1 || party || landing || !drawings().length) return null;
    if (!S.linked) return status === 'error' ? 'error' : 'offer';
    return seen === false && S.book.counted === 0 ? 'empty' : null;
  }

  // Lays the right paper over the cards or takes it away; the island makes room for it.
  function tend() {
    const want = needed();
    if (want === paper || drag) return;
    paper = want;
    ask.hidden = !want;
    if (want) {
      const [says, more, does] = PAPERS[want];
      ask.querySelector('span').textContent = says;
      ask.querySelector('small').textContent = more;
      ask.querySelector('.key').textContent = does;
      ask.querySelector('.key').hidden = !does;
      ask.querySelector('.key').disabled = asking;
    }
    frameIsland(framed);
  }

  // Steps are asked for only by the island they are for: what the other one does not take is not lost, the total keeps growing.
  function read() {
    if (S.linked && shown === 'own' && !Phone.away) Phone.tell({ type: 'steps', since: S.book.since });
  }

  function hearHealth(says) {
    status = says;
    const own = mine(); // whatever is on the screen, this is about one's own island
    // Neither of these is saved by itself, so the app is told of a change here. none: no Health on this device, the finger is all there is.
    if (says === 'none' && !own.finger) { own.finger = true; tellIsland(); }
    // new: a new phone with an old save, or the permission was away: it is asked for again, and the book goes on.
    if (says === 'new' && own.linked) { own.linked = false; tellIsland(); }
    if (asking) { // the answer to connect()
      asking = false;
      ask.querySelector('.key').disabled = false;
      paper = undefined; // looked at anew
      if (says === 'asked' && !own.linked) {
        own.linked = true;
        own.finger = false; // from now on the real ones
        const had = own.day?.key === Clock.day() && own.day.phone > 0; // steps of this day were counted already
        own.book = Steps.again(own.book, had);
        Phone.feel('success');
        save(own, 'own');
      }
    }
    read();
    write();
    tend();
    wake();
    if (toLink) { toLink = false; connect(); }
  }

  // An answer can come late, after all has been erased: then it counts from another moment, and is not for this island. Or after the island was
  // left: it is let go, and enter() asks again. The total counts from the same moment, so no step is lost.
  function hearSteps({ failed, since, total, today: day }) {
    if (failed || !S.linked || since !== S.book.since || shown !== 'own' || Phone.away) return;
    const { fresh: more, book } = Steps.credit(S.book, total);
    if (total > 0 || day > 0) seen = true; // steps of today that are not for this island show as well that Health answers
    else if (seen === null) seen = false;
    const anew = book.since !== S.book.since; // it counts from another moment now: asked again at once
    S.book = book;
    S.bank += more;
    if (more) pour = null; // it begins again, as fast as all of them need
    if (Number.isFinite(day)) today().phone = day;
    if (more || anew) save(); // kept before a single one of them is shown
    if (anew) read();
    wake();
  }

  window.fromApp = (message) => {
    if (message.type === 'health') hearHealth(message.status);
    if (message.type === 'steps') hearSteps(message);
    if (message.type === 'asleep') { Sound.sleep(true); stopReplay(); letGo(); save(); sendPictures(); }
    if (message.type === 'awake') { Sound.sleep(false); lookOut(); read(); wake(); }
    if (message.type === 'leave') leave();
    if (message.type === 'sounds') Sound.set(message);
    if (message.type === 'sound') Sound.play(message.name);
    if (message.type === 'show') { showAlone(message); read(); }
    if (message.type === 'enter') { figures = message.numbers !== false; enter(); read(); }
    if (message.type === 'link') { if (status === null) toLink = true; else connect(); }
    if (message.type === 'try') tryOut(message.what, message.on);
    if (message.type === 'lay') layFirst(message.id);
    if (message.type === 'renew') startOver();
    if (message.type === 'visit') visit(message.island, message.title);
    if (message.type === 'home') goBack();
  };

  // Once the island is there: from now on the app may speak.
  function begins() {
    Phone.tell({ type: 'ready' });
    if (Phone.inApp) Phone.tell({ type: 'health' });
    tellIsland();
    setInterval(() => { if (!document.hidden && !Phone.away) { lookOut(); read(); } }, 15000);
  }

  return {
    begins, tend, write, lit,
    get open() { return open; },
    close: () => { if (open) show(false); },
    besides: (on) => phone.classList.toggle('alone', on), // the island is alone behind a screen of the app: no button of the page is there
    visits: (on) => phone.classList.toggle('visit', on), // it is not one's own island: no way to the others
    films: (on) => phone.classList.toggle('film', on), // the island grows once more: only the way out of that is there
    sails: (on) => phone.classList.toggle('sailing', on), // on the way to another island: only the way back to the app is there
    // How high the paper over the cards is, with the air above it.
    room: () => (paper ? ask.offsetHeight + 16 : 0),
    dress: (name, value) => phone.style.setProperty(`--${name}`, value),
  };
})();
