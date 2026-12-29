// Helpers for today.json, after plan.js, whose `keep`, `ago` and `reads` it uses.
(() => {
  const plain = (text) => text.replace(/\u00a0/g, ' ');
  const all = () => [...document.querySelectorAll('[aria-label], [role=button]')].filter((e) => e.getBoundingClientRect().width);
  const named = (words) => all().find((e) => plain(e.getAttribute('aria-label') || e.textContent).includes(words));
  window.home = (change) => window.keep(change);
  window.steady = (steps) => [{ from: '2026-10-05', steps }];
  // A goal that no day reaches from `from` to the day before `to`, and one that every day reaches around that; today’s is not reached yet.
  window.missed = (from, to) => [{ from: '2026-10-05', steps: 1000 }, { from, steps: 40000 }, { from: to, steps: 1000 }, { from: '2026-12-26', steps: 8000 }];
  window.thePlan = (felt, last) => ({ level: 1, week: 2, weeks: 2, since: '2026-12-01', walks: 8, seconds: 9000, last, done: felt.map((one, i) => ({ day: window.ago(4 - i), walk: 'before' + i, felt: one })) });
  window.walkedToday = () => {
    const start = Date.now() - 3600000;
    localStorage.setItem('bream-walks', JSON.stringify({ v: 1, draws: false, walks: [{ id: 'w', start, end: start + 700000, seconds: 700, metres: 800, steps: 1100, kcal: 30, brisk: 2, route: [] }], aim: null, late: null }));
    return 1;
  };
  // How high a thing with these words is: a control, or else the text alone.
  window.tall = (words) => (named(words) ?? [...document.querySelectorAll('*')].find((e) => !e.children.length && plain(e.textContent) === words))?.getBoundingClientRect().height ?? 0;
  window.pressable = (words) => Boolean([...document.querySelectorAll('[role=button]')].find((e) => e.getBoundingClientRect().width && plain(e.textContent).includes(words) && !plain(e.textContent).includes('Partir en balade')));
  // What the card of the week reads out, day by day.
  window.week = () => plain(all().map((e) => e.getAttribute('aria-label') || '').find((label) => label.includes('lundi')))
    .split(/\. (?=lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/).slice(1).map((day) => day.split(', ')[1]);
  // The series and the name under it do not touch.
  window.apart = () => {
    const phone = window.frames['bream-phone']; // a wide window with a mouse, as Safari’s engine has, shows the app in a frame
    if (phone) return phone.apart();
    const flame = named('Série de')?.getBoundingClientRect();
    const hello = [...document.querySelectorAll('h2, [role=heading]')].find((e) => /^Bon(jour|soir)/.test(e.textContent)).getBoundingClientRect();
    return !flame || flame.bottom <= hello.top + 0.5 || flame.left >= hello.right - 0.5;
  };
})();
